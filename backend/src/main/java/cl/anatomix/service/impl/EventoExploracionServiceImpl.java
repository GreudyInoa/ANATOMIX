package cl.anatomix.service.impl;

import cl.anatomix.dto.EventoExploracionIn;
import cl.anatomix.dto.EventoExploracionOut;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.EventoExploracionDocument;
import cl.anatomix.entity.InscripcionCurso;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.exception.ServicioDocumentalNoDisponibleException;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.InscripcionCursoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.mongo.EventoExploracionRepository;
import cl.anatomix.security.LimitadorVentanaDeslizante;
import cl.anatomix.service.EventoExploracionService;
import com.mongodb.MongoException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.data.mongodb.core.index.IndexOperations;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación documental (MongoDB) de {@link EventoExploracionService} con validación relacional
 * complementaria sobre PostgreSQL.
 *
 * <p>Aplica limitación de frecuencia en memoria por usuario (40 eventos cada 10 segundos), lista
 * blanca estricta de tipos de evento, {@code meshKeys} y metadatos no sensibles, deduplicación por
 * índice único {@code ux_evento_exploracion_evento_id} y tolerancia a indisponibilidad de MongoDB
 * sin bloquear el arranque ni la operación transaccional en PostgreSQL.
 */
@Service
public class EventoExploracionServiceImpl implements EventoExploracionService {
    private static final Logger LOG = LoggerFactory.getLogger(EventoExploracionServiceImpl.class);

    private static final Set<String> TIPOS_PERMITIDOS = Set.of(
            "INICIO_EXPLORACION",
            "SELECCION_ESTRUCTURA",
            "CAMBIO_MODO_VISUAL",
            "AISLAMIENTO_ESTRUCTURA",
            "APERTURA_VISOR_AMPLIADO",
            "CIERRE_VISOR_AMPLIADO",
            "FIN_EXPLORACION"
    );

    private static final Set<String> TIPOS_CON_ESTRUCTURA = Set.of(
            "SELECCION_ESTRUCTURA",
            "AISLAMIENTO_ESTRUCTURA"
    );

    private static final Set<String> MESH_KEYS_OJO_PERMITIDAS = Set.of(
            "cornea", "iris", "pupila", "cristalino", "retina", "nervio_optico", "esclerotica",
            "coroides", "disco_optico", "macula", "fovea", "humor_acuoso", "humor_vitreo",
            "cuerpo_ciliar", "procesos_ciliares", "ligamentos_suspensorios", "limbo"
    );

    private static final Set<String> METADATOS_PERMITIDOS = Set.of(
            "modoVisual",
            "aislada",
            "ampliado",
            "grupoAnatomico",
            "tiempoCargaMs",
            "duracionSegundos",
            "origenSeleccion"
    );

    private static final Pattern VALOR_TEXTO_SEGURO = Pattern.compile("^[A-Za-z0-9_.-]{1,60}$");
    private static final int LIMITE_VENTANA_EVENTOS = 40;
    private static final Duration VENTANA_DURACION = Duration.ofSeconds(10);
    private static final int MAX_USUARIOS_VENTANA = 10_000;

    private final EventoExploracionRepository repositorio;
    private final MongoTemplate mongoTemplate;
    private final UnidadAnatomicaRepository unidades;
    private final CursoRepository cursos;
    private final InscripcionCursoRepository inscripciones;
    private final AtomicBoolean indicesAsegurados = new AtomicBoolean(false);
    private final LimitadorVentanaDeslizante limitadorFrecuencia;
    private final Clock reloj;

    @Autowired
    public EventoExploracionServiceImpl(
            EventoExploracionRepository repositorio,
            MongoTemplate mongoTemplate,
            UnidadAnatomicaRepository unidades,
            CursoRepository cursos,
            InscripcionCursoRepository inscripciones) {
        this(repositorio, mongoTemplate, unidades, cursos, inscripciones,
                Clock.systemUTC(), MAX_USUARIOS_VENTANA);
    }

    public EventoExploracionServiceImpl(
            EventoExploracionRepository repositorio,
            MongoTemplate mongoTemplate,
            UnidadAnatomicaRepository unidades,
            CursoRepository cursos,
            InscripcionCursoRepository inscripciones,
            Clock reloj,
            int maxUsuariosVentana) {
        this.repositorio = repositorio;
        this.mongoTemplate = mongoTemplate;
        this.unidades = unidades;
        this.cursos = cursos;
        this.inscripciones = inscripciones;
        this.reloj = reloj;
        this.limitadorFrecuencia = new LimitadorVentanaDeslizante(
                LIMITE_VENTANA_EVENTOS, VENTANA_DURACION, maxUsuariosVentana, reloj);
    }

    /**
     * Intenta asegurar los cuatro índices declarados en la colección {@code evento_exploracion} al
     * completar el arranque de Spring, registrando advertencia sin abortar si MongoDB no responde.
     */
    @EventListener(ApplicationReadyEvent.class)
    public void inicializarIndicesAlArrancar() {
        intentarAsegurarIndices();
    }

    /**
     * {@inheritDoc}
     *
     * <p>Reintenta asegurar los índices bajo demanda si no quedaron inicializados en el arranque,
     * traduce {@link DuplicateKeyException} a respuesta idempotente y encapsula fallos de
     * conectividad de MongoDB en {@link ServicioDocumentalNoDisponibleException}.
     */
    @Override
    public EventoExploracionOut registrar(UUID actorId, EventoExploracionIn entrada) {
        aplicarLimitadorFrecuencia(actorId);
        validarContratoFuncional(actorId, entrada);

        Instant ahora = reloj.instant();
        Map<String, Object> metaLimpia = sanitizarMetadatos(entrada.metadatos());
        String eventoIdStr = entrada.eventoId().toString();

        EventoExploracionDocument documento = new EventoExploracionDocument(
                eventoIdStr,
                actorId.toString(),
                entrada.sesionExploracionId().toString(),
                entrada.unidadId().toString(),
                entrada.organoSlug().trim(),
                entrada.modeloVersion() != null ? entrada.modeloVersion().trim() : null,
                entrada.estructuraMeshKey() != null ? entrada.estructuraMeshKey().trim() : null,
                entrada.cursoId() != null ? entrada.cursoId().toString() : null,
                entrada.tipoEvento().trim(),
                ahora,
                metaLimpia
        );

        try {
            if (!indicesAsegurados.get()) {
                intentarAsegurarIndicesConPropagacion();
            }
            repositorio.insert(documento);
            return new EventoExploracionOut(entrada.eventoId(), documento.getTipoEvento(), ahora, false);
        } catch (DuplicateKeyException dup) {
            return repositorio.findByEventoId(eventoIdStr)
                    .map(existente -> new EventoExploracionOut(
                            entrada.eventoId(), existente.getTipoEvento(), existente.getOcurridoEn(), true))
                    .orElseGet(() -> new EventoExploracionOut(
                            entrada.eventoId(), documento.getTipoEvento(), ahora, true));
        } catch (DataAccessException | MongoException ex) {
            indicesAsegurados.set(false);
            LOG.warn("Registro documental de exploración no disponible temporalmente ({})",
                    ex.getClass().getSimpleName());
            throw new ServicioDocumentalNoDisponibleException(
                    "El registro técnico de exploración no está disponible temporalmente. Puedes continuar usando el visor.");
        }
    }

    private void intentarAsegurarIndices() {
        try {
            crearIndicesDeclarados();
            indicesAsegurados.set(true);
        } catch (DataAccessException | MongoException ex) {
            LOG.warn("MongoDB no disponible durante inicialización de índices ({}). La aplicación continúa operativa.",
                    ex.getClass().getSimpleName());
        }
    }

    private void intentarAsegurarIndicesConPropagacion() {
        crearIndicesDeclarados();
        indicesAsegurados.set(true);
    }

    private void crearIndicesDeclarados() {
        IndexOperations ops = mongoTemplate.indexOps(EventoExploracionDocument.class);
        ops.createIndex(new Index()
                .on("eventoId", Sort.Direction.ASC)
                .unique()
                .named("ux_evento_exploracion_evento_id"));
        ops.createIndex(new Index()
                .on("unidadId", Sort.Direction.ASC)
                .on("ocurridoEn", Sort.Direction.DESC)
                .named("ix_evento_exploracion_unidad_fecha"));
        ops.createIndex(new Index()
                .on("usuarioId", Sort.Direction.ASC)
                .on("ocurridoEn", Sort.Direction.DESC)
                .named("ix_evento_exploracion_usuario_fecha"));
        ops.createIndex(new Index()
                .on("sesionExploracionId", Sort.Direction.ASC)
                .on("ocurridoEn", Sort.Direction.ASC)
                .named("ix_evento_exploracion_sesion_fecha"));
    }

    private void aplicarLimitadorFrecuencia(UUID actorId) {
        if (!limitadorFrecuencia.intentarConsumir(actorId)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Se alcanzó el límite temporal de eventos de exploración.");
        }
    }

    /**
     * Expulsa de memoria las ventanas de usuarios que ya expiraron respecto al reloj vigente.
     *
     * @return cantidad de entradas de usuario eliminadas.
     */
    public int limpiarVentanasInactivas() {
        return limitadorFrecuencia.limpiarInactivos();
    }

    /**
     * Devuelve el número actual de usuarios retenidos en el limitador de frecuencia en memoria.
     *
     * @return cantidad de ventanas activas en memoria.
     */
    public int ventanasActivasEnMemoria() {
        return limitadorFrecuencia.entradasActivas();
    }

    private void validarContratoFuncional(UUID actorId, EventoExploracionIn entrada) {
        String tipo = entrada.tipoEvento().trim();
        if (!TIPOS_PERMITIDOS.contains(tipo)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El tipo de evento de exploración no es válido.");
        }

        UnidadAnatomica unidad = unidades.findById(entrada.unidadId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "La unidad anatómica indicada no existe."));

        if (!UnidadAnatomica.DISPONIBLE.equals(unidad.getEstado())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La unidad anatómica indicada aún no está habilitada.");
        }

        String meshKey = entrada.estructuraMeshKey() != null ? entrada.estructuraMeshKey().trim() : null;
        if (TIPOS_CON_ESTRUCTURA.contains(tipo) && (meshKey == null || meshKey.isEmpty())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Este tipo de evento requiere una estructura anatómica.");
        }
        if (meshKey != null && "ojo-humano".equals(unidad.getSlug()) && !MESH_KEYS_OJO_PERMITIDAS.contains(meshKey)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La estructura anatómica indicada no pertenece al modelo.");
        }

        if (entrada.cursoId() != null) {
            Curso curso = cursos.findById(entrada.cursoId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "No tienes acceso al contexto de curso indicado."));
            if (Curso.ELIMINADO.equals(curso.getEstado())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "El curso indicado no está disponible.");
            }
            boolean esDocentePropietario = actorId.equals(curso.getDocenteId());
            boolean esEstudianteActivo = Curso.PUBLICADO.equals(curso.getEstado())
                    && inscripciones.existsByCursoIdAndEstudianteIdAndEstado(curso.getId(), actorId, InscripcionCurso.ACTIVA);
            if (!esDocentePropietario && !esEstudianteActivo) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No tienes permiso sobre el curso indicado.");
            }
        }
    }

    private Map<String, Object> sanitizarMetadatos(Map<String, Object> origen) {
        if (origen == null || origen.isEmpty()) {
            return Map.of();
        }
        Map<String, Object> salida = new LinkedHashMap<>();
        for (Map.Entry<String, Object> par : origen.entrySet()) {
            String clave = par.getKey();
            Object valor = par.getValue();
            if (clave == null || !METADATOS_PERMITIDOS.contains(clave)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Metadato técnico no permitido en el evento.");
            }
            if (valor == null) {
                continue;
            }
            if (valor instanceof Boolean b) {
                salida.put(clave, b);
            } else if (valor instanceof Number num) {
                double d = num.doubleValue();
                if (!Double.isFinite(d) || d < 0 || d > 86_400_000d) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Valor numérico fuera de rango en metadatos.");
                }
                salida.put(clave, Math.round(d));
            } else if (valor instanceof String txt) {
                String limpio = txt.trim();
                if (!VALOR_TEXTO_SEGURO.matcher(limpio).matches()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Valor textual inválido en metadatos técnicos.");
                }
                salida.put(clave, limpio);
            } else {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tipo de metadato no admitido.");
            }
        }
        return salida;
    }
}
