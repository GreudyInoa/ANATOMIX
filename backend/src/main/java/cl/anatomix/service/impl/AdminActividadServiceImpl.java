package cl.anatomix.service.impl;

import cl.anatomix.dto.ActividadIn;
import cl.anatomix.dto.ActividadOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.PreguntaMotorIn;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.AuditoriaAdmin;
import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.OpcionRespuesta;
import cl.anatomix.entity.Pregunta;
import cl.anatomix.entity.TipoPregunta;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.AuditoriaAdminRepository;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.IntentoActividadRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.AdminActividadService;
import cl.anatomix.service.MotorPreguntasService;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA de {@link AdminActividadService}.
 *
 * <p>Restringe todas las operaciones con {@code @PreAuthorize} y verificación de usuario activo con
 * rol {@code ADMIN}, aislando estrictamente actividades generales ({@code ORIGEN_ADMIN},
 * {@code MODO_PUBLICA}, {@code cursoId == null}). Carga contexto de unidades, modelos, conteos de
 * preguntas e intentos por lotes y registra cada mutación en {@link AuditoriaAdmin} dentro de la
 * misma transacción.
 */
@Service
@Transactional(readOnly = true)
public class AdminActividadServiceImpl implements AdminActividadService {
    private static final String COMO_ADMIN = "hasAuthority('ADMIN') and #actor.toString() == authentication.name";
    private static final Set<String> ESTADOS_FILTRO = Set.of(
            Actividad.ESTADO_BORRADOR, Actividad.ESTADO_PUBLICADA, Actividad.ESTADO_ARCHIVADA);
    private static final Set<String> TIPOS_VALIDOS = Set.of(
            Actividad.PRACTICA_QUIZ, Actividad.PRACTICA_VERDADERO_FALSO, Actividad.PRACTICA_MIXTA);

    private final ActividadRepository actividades;
    private final IntentoActividadRepository intentos;
    private final UsuarioRepository usuarios;
    private final ModeloAnatomicoRepository modelos;
    private final UnidadAnatomicaRepository unidades;
    private final EstructuraAnatomicaRepository estructurasRepo;
    private final MotorPreguntasService motorPreguntas;
    private final AuditoriaAdminRepository auditoria;

    public AdminActividadServiceImpl(
            ActividadRepository actividades,
            IntentoActividadRepository intentos,
            UsuarioRepository usuarios,
            ModeloAnatomicoRepository modelos,
            UnidadAnatomicaRepository unidades,
            EstructuraAnatomicaRepository estructurasRepo,
            MotorPreguntasService motorPreguntas,
            AuditoriaAdminRepository auditoria) {
        this.actividades = actividades;
        this.intentos = intentos;
        this.usuarios = usuarios;
        this.modelos = modelos;
        this.unidades = unidades;
        this.estructurasRepo = estructurasRepo;
        this.motorPreguntas = motorPreguntas;
        this.auditoria = auditoria;
    }

    /**
     * {@inheritDoc}
     *
     * <p>Resuelve en bloque unidades, modelos, conteos de preguntas e indicador de intentos previos.
     */
    @Override
    @PreAuthorize(COMO_ADMIN)
    public PageDto<ActividadOut> listar(UUID actor, String q, String estado, UUID unidadId, Pageable pagina) {
        adminVigente(actor);
        String filtroEstado = limpiarEstado(estado);
        String texto = limpiar(q);
        Page<Actividad> resultado = actividades.buscarAdminGenerales(texto, filtroEstado, unidadId, pagina);
        ContextoSalida ctx = cargarContexto(resultado.getContent());
        return PageDto.de(resultado.map(a -> salida(a, ctx, false)));
    }

    @Override
    @PreAuthorize(COMO_ADMIN)
    public PageDto<ActividadOut> listarPorModelo(UUID actor, String q, String estado, UUID modeloId, Pageable pagina) {
        adminVigente(actor);
        Page<Actividad> resultado = actividades.buscarAdminPorModelo(limpiar(q), limpiarEstado(estado), modeloId, pagina);
        ContextoSalida ctx = cargarContexto(resultado.getContent());
        return PageDto.de(resultado.map(a -> salida(a, ctx, false)));
    }

    /**
     * {@inheritDoc}
     *
     * <p>Persiste la actividad y el registro {@code ACTIVIDAD_CREADA} en una misma transacción.
     */
    @Override
    @Transactional
    @PreAuthorize(COMO_ADMIN)
    public ActividadOut crear(UUID actor, ActividadIn entrada) {
        adminVigente(actor);
        if (entrada.version() != 0) {
            throw error(HttpStatus.BAD_REQUEST, "La versión inicial debe ser cero.");
        }
        validarTextoSeguro(entrada.titulo(), "Ingresa un título válido.");
        validarTextoSeguro(entrada.descripcion(), "Ingresa una descripción válida.");
        List<PreguntaMotorIn> preguntasMotor = convertirPreguntasMotor(entrada);
        if (!preguntasMotor.isEmpty()) {
            motorPreguntas.validarListaPreguntas(preguntasMotor, 1, 20);
        }
        String tipoPractica = motorPreguntas.derivarTipoPractica(preguntasMotor,
                limpiarTipoOpcional(entrada.tipoPractica()));
        AnatomiaResuelta anatomia = validarAnatomia(entrada.modeloId(), entrada.estructuraIds(), null);

        Actividad nueva = Actividad.crearGeneralAdmin(
                actor,
                entrada.titulo(),
                entrada.descripcion(),
                tipoPractica,
                anatomia.unidadId(),
                anatomia.modeloId(),
                anatomia.estructuras());
        verificarTituloUnico(nueva.getTitulo(), nueva.getId());
        nueva.reemplazarPreguntas(motorPreguntas.construirPreguntas(preguntasMotor));
        Actividad guardada = guardar(nueva);
        auditoria.save(AuditoriaAdmin.porActor(
                actor, "ACTIVIDAD_CREADA", "ACTIVIDAD_GENERAL", guardada.getId(),
                guardada.getTitulo(), null, guardada.getEstado(),
                "Actividad general creada con " + guardada.getPreguntas().size() + " pregunta(s)."));
        ContextoSalida ctx = cargarContexto(List.of(guardada));
        return salida(guardada, ctx, true);
    }

    /** {@inheritDoc} */
    @Override
    @PreAuthorize(COMO_ADMIN)
    public ActividadOut detalle(UUID actor, UUID id) {
        adminVigente(actor);
        Actividad actividad = obtenerGeneralActiva(id);
        ContextoSalida ctx = cargarContexto(List.of(actividad));
        return salida(actividad, ctx, true);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Fuerza {@code flush()} al limpiar preguntas previas antes de insertar el nuevo conjunto
     * para evitar colisiones de orden único y audita {@code ACTIVIDAD_EDITADA}.
     */
    @Override
    @Transactional
    @PreAuthorize(COMO_ADMIN)
    public ActividadOut editar(UUID actor, UUID id, ActividadIn entrada) {
        adminVigente(actor);
        Actividad actividad = obtenerGeneralActiva(id);
        verificarVersion(actividad, entrada.version());
        if (!Actividad.ESTADO_BORRADOR.equals(actividad.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Pasa la actividad a borrador antes de editarla.");
        }
        if (intentos.existsByActividadId(id)) {
            throw error(HttpStatus.CONFLICT,
                    "La actividad ya tiene entregas registradas y no puede modificarse para preservar los resultados históricos.");
        }
        validarTextoSeguro(entrada.titulo(), "Ingresa un título válido.");
        validarTextoSeguro(entrada.descripcion(), "Ingresa una descripción válida.");
        List<PreguntaMotorIn> preguntasMotor = convertirPreguntasMotor(entrada);
        if (!preguntasMotor.isEmpty()) {
            motorPreguntas.validarListaPreguntas(preguntasMotor, 1, 20);
        }
        String tipoPractica = motorPreguntas.derivarTipoPractica(preguntasMotor,
                limpiarTipoOpcional(entrada.tipoPractica()));
        AnatomiaResuelta anatomia = validarAnatomia(entrada.modeloId(), entrada.estructuraIds(), actividad);

        verificarTituloUnico(entrada.titulo().trim(), id);
        actividad.editarPractica(actor, entrada.titulo(), entrada.descripcion(), tipoPractica,
                anatomia.unidadId(), anatomia.modeloId(), anatomia.estructuras());
        actividad.reemplazarPreguntas(List.of());
        actividades.flush();
        actividad.reemplazarPreguntas(motorPreguntas.construirPreguntas(preguntasMotor));
        Actividad guardada = guardar(actividad);
        auditoria.save(AuditoriaAdmin.porActor(
                actor, "ACTIVIDAD_EDITADA", "ACTIVIDAD_GENERAL", guardada.getId(),
                guardada.getTitulo(), guardada.getEstado(), guardada.getEstado(),
                "Edición en borrador (" + guardada.getPreguntas().size() + " pregunta(s))."));
        ContextoSalida ctx = cargarContexto(List.of(guardada));
        return salida(guardada, ctx, true);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    @PreAuthorize(COMO_ADMIN)
    public ActividadOut cambiarEstado(UUID actor, UUID id, long version, String accion) {
        adminVigente(actor);
        Actividad actividad = obtenerGeneralActiva(id);
        verificarVersion(actividad, version);
        String estadoAnterior = actividad.getEstado();
        String op = accion == null ? "" : accion.trim().toUpperCase(java.util.Locale.ROOT);

        String nuevoEstado;
        String accionAudit;
        switch (op) {
            case "PUBLICAR" -> {
                if (!Actividad.ESTADO_BORRADOR.equals(estadoAnterior)) {
                    throw error(HttpStatus.CONFLICT, "Solo se pueden publicar actividades en borrador.");
                }
                if (actividad.getPreguntas().isEmpty()) {
                    throw error(HttpStatus.CONFLICT, "Agrega al menos una pregunta válida antes de publicar la actividad.");
                }
                nuevoEstado = Actividad.ESTADO_PUBLICADA;
                accionAudit = "ACTIVIDAD_PUBLICADA";
            }
            case "BORRADOR" -> {
                if (!Actividad.ESTADO_PUBLICADA.equals(estadoAnterior)) {
                    throw error(HttpStatus.CONFLICT, "Solo se puede retirar a borrador una actividad publicada.");
                }
                nuevoEstado = Actividad.ESTADO_BORRADOR;
                accionAudit = "ACTIVIDAD_BORRADOR";
            }
            case "ARCHIVAR" -> {
                if (!Actividad.ESTADO_PUBLICADA.equals(estadoAnterior)
                        && !Actividad.ESTADO_BORRADOR.equals(estadoAnterior)) {
                    throw error(HttpStatus.CONFLICT, "La actividad ya se encuentra archivada.");
                }
                nuevoEstado = Actividad.ESTADO_ARCHIVADA;
                accionAudit = "ACTIVIDAD_ARCHIVADA";
            }
            case "RESTAURAR" -> {
                if (!Actividad.ESTADO_ARCHIVADA.equals(estadoAnterior)) {
                    throw error(HttpStatus.CONFLICT, "Solo se pueden restaurar desde archivo actividades archivadas.");
                }
                nuevoEstado = Actividad.ESTADO_BORRADOR;
                accionAudit = "ACTIVIDAD_RESTAURADA";
            }
            default -> throw error(HttpStatus.BAD_REQUEST, "Acción de estado no admitida.");
        }

        actividad.cambiarEstadoAdmin(nuevoEstado, actor);
        Actividad guardada = guardar(actividad);
        auditoria.save(AuditoriaAdmin.porActor(
                actor, accionAudit, "ACTIVIDAD_GENERAL", guardada.getId(),
                guardada.getTitulo(), estadoAnterior, nuevoEstado, null));
        ContextoSalida ctx = cargarContexto(List.of(guardada));
        return salida(guardada, ctx, true);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    @PreAuthorize(COMO_ADMIN)
    public void eliminar(UUID actor, UUID id) {
        adminVigente(actor);
        Actividad actividad = obtenerGeneralActiva(id);
        String estadoAnterior = actividad.getEstado();
        actividad.eliminar(actor);
        guardar(actividad);
        auditoria.save(AuditoriaAdmin.porActor(
                actor, "ACTIVIDAD_ELIMINADA", "ACTIVIDAD_GENERAL", actividad.getId(),
                actividad.getTitulo(), estadoAnterior, Actividad.ESTADO_ELIMINADA,
                "Enviada a papelera administrativa."));
    }

    private Actividad obtenerGeneralActiva(UUID id) {
        Actividad actividad = actividades.detalle(id)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Actividad no encontrada."));
        if (!Actividad.ORIGEN_ADMIN.equals(actividad.getOrigen())
                || !Actividad.MODO_PUBLICA.equals(actividad.getModo())
                || actividad.getCursoId() != null) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para gestionar recursos privados de docentes o cursos.");
        }
        if (Actividad.ESTADO_ELIMINADA.equals(actividad.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Actividad no encontrada.");
        }
        return actividad;
    }

    private void adminVigente(UUID actor) {
        Usuario usuario = usuarios.findById(actor).filter(Usuario::estaActivo)
                .orElseThrow(() -> error(HttpStatus.UNAUTHORIZED, "La sesión no está vigente."));
        if (!usuario.getRoles().contains("ADMIN")) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere acceso administrativo vigente.");
        }
    }

    private void verificarVersion(Actividad actividad, long version) {
        if (actividad.getVersion() != version) {
            throw error(HttpStatus.CONFLICT, "La actividad cambió; actualiza la vista e inténtalo nuevamente.");
        }
    }

    private void verificarTituloUnico(String titulo, UUID excluirId) {
        if (actividades.existeTituloGeneralActivo(titulo, excluirId)) {
            throw error(HttpStatus.CONFLICT, "Ya existe una actividad general activa con ese título.");
        }
    }

    private Actividad guardar(Actividad actividad) {
        try {
            return actividades.saveAndFlush(actividad);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "La actividad cambió; actualiza la vista e inténtalo nuevamente.");
        } catch (DataIntegrityViolationException ex) {
            throw error(HttpStatus.CONFLICT, "Ya existe una actividad general activa con ese título.");
        }
    }

    private String limpiarEstado(String estado) {
        if (estado == null || estado.isBlank()) return "";
        String limpio = estado.trim();
        if (!ESTADOS_FILTRO.contains(limpio)) {
            throw error(HttpStatus.BAD_REQUEST, "Estado de filtro inválido.");
        }
        return limpio;
    }

    private String limpiarTipoOpcional(String tipo) {
        if (tipo == null || tipo.isBlank()) return Actividad.PRACTICA_QUIZ;
        String limpio = tipo.trim();
        if (!TIPOS_VALIDOS.contains(limpio)) {
            throw error(HttpStatus.BAD_REQUEST, "Tipo de actividad inválido.");
        }
        return limpio;
    }

    private String limpiar(String q) {
        if (q == null || q.isBlank()) return "";
        String limpia = q.trim();
        if (limpia.length() > 160 || limpia.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, "Revisa el texto de búsqueda.");
        }
        return limpia;
    }

    private void validarTextoSeguro(String texto, String mensaje) {
        if (texto == null || texto.isBlank() || texto.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, mensaje);
        }
    }

    private List<PreguntaMotorIn> convertirPreguntasMotor(ActividadIn entrada) {
        if (entrada.preguntas() == null || entrada.preguntas().isEmpty()) {
            return List.of();
        }
        String tipoPorDefecto = Actividad.PRACTICA_VERDADERO_FALSO.equals(
                entrada.tipoPractica() == null ? "" : entrada.tipoPractica().trim())
                ? TipoPregunta.VERDADERO_FALSO.name()
                : TipoPregunta.ALTERNATIVAS.name();
        List<PreguntaMotorIn> lista = new ArrayList<>(entrada.preguntas().size());
        for (ActividadIn.PreguntaIn p : entrada.preguntas()) {
            String tipoPregunta = (p.tipo() == null || p.tipo().isBlank()) ? tipoPorDefecto : p.tipo().trim();
            boolean multiple = Boolean.TRUE.equals(p.seleccionMultiple());
            List<PreguntaMotorIn.OpcionIn> opciones = p.opciones() == null
                    ? List.of()
                    : p.opciones().stream()
                            .map(o -> new PreguntaMotorIn.OpcionIn(o.texto(), o.correcta()))
                            .toList();
            lista.add(new PreguntaMotorIn(
                    tipoPregunta, p.enunciado(), p.explicacion(), p.puntos(), multiple, opciones));
        }
        return lista;
    }

    private record AnatomiaResuelta(UUID unidadId, UUID modeloId, Set<EstructuraAnatomica> estructuras) {}

    private AnatomiaResuelta validarAnatomia(UUID modeloId, List<UUID> estructuraIds, Actividad existente) {
        List<UUID> ids = estructuraIds == null ? List.of() : estructuraIds;
        boolean asociacionHistorica = existente != null && Objects.equals(modeloId, existente.getModeloId())
                && ids.size() == existente.getEstructuras().size()
                && existente.getEstructuras().stream().map(EstructuraAnatomica::getId).collect(Collectors.toSet())
                        .equals(new HashSet<>(ids));
        if (modeloId == null) {
            if (!ids.isEmpty()) {
                throw error(HttpStatus.BAD_REQUEST, "Selecciona un modelo anatómico antes de vincular estructuras.");
            }
            return new AnatomiaResuelta(Actividad.OJO_ID, null, Set.of());
        }
        ModeloAnatomico modelo = modelos.findById(modeloId)
                .filter(m -> asociacionHistorica || m.estaUtilizable())
                .orElseThrow(() -> error(HttpStatus.BAD_REQUEST, "El modelo anatómico seleccionado no está disponible."));
        if (!asociacionHistorica && !unidades.findById(modelo.getUnidadId())
                .map(u -> UnidadAnatomica.DISPONIBLE.equals(u.getEstado())).orElse(false)) {
            throw error(HttpStatus.BAD_REQUEST, "La unidad anatómica seleccionada no está disponible.");
        }
        if (ids.isEmpty()) {
            return new AnatomiaResuelta(modelo.getUnidadId(), modelo.getId(), Set.of());
        }
        Map<UUID, EstructuraAnatomica> permitidas = estructurasRepo.findByModeloIdOrderByOrdenAsc(modelo.getId())
                .stream()
                .collect(Collectors.toMap(EstructuraAnatomica::getId, Function.identity()));
        Set<EstructuraAnatomica> resueltas = new LinkedHashSet<>();
        for (UUID eid : ids) {
            EstructuraAnatomica estructura = permitidas.get(eid);
            if (estructura == null) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Una de las estructuras seleccionadas no pertenece al modelo elegido.");
            }
            resueltas.add(estructura);
        }
        return new AnatomiaResuelta(modelo.getUnidadId(), modelo.getId(), resueltas);
    }

    private record ModeloInfo(String nombre, String slug) {}

    private record ContextoSalida(
            Map<UUID, ModeloInfo> modelosPorId,
            Map<UUID, UnidadAnatomica> unidadesPorId,
            Map<UUID, Integer> preguntasPorActividad,
            Set<UUID> actividadesConIntentos) {}

    private ContextoSalida cargarContexto(Collection<Actividad> lista) {
        if (lista.isEmpty()) {
            return new ContextoSalida(Map.of(), Map.of(), Map.of(), Set.of());
        }
        Set<UUID> actividadIds = lista.stream().map(Actividad::getId).collect(Collectors.toSet());
        Set<UUID> modeloIds = lista.stream().map(Actividad::getModeloId).filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Set<UUID> unidadIds = lista.stream().map(Actividad::getUnidadId).filter(Objects::nonNull)
                .collect(Collectors.toCollection(HashSet::new));

        List<ModeloAnatomico> encontrados = modeloIds.isEmpty() ? List.of() : modelos.findAllById(modeloIds);
        encontrados.forEach(m -> unidadIds.add(m.getUnidadId()));

        Map<UUID, UnidadAnatomica> unidadesMap = unidadIds.isEmpty()
                ? Map.of()
                : unidades.findAllById(unidadIds).stream()
                        .collect(Collectors.toMap(UnidadAnatomica::getId, Function.identity()));

        Map<UUID, ModeloInfo> modelosMap = new HashMap<>();
        for (ModeloAnatomico m : encontrados) {
            UnidadAnatomica u = unidadesMap.get(m.getUnidadId());
            if (u != null) {
                modelosMap.put(m.getId(), new ModeloInfo(u.getNombre(), u.getSlug()));
            }
        }

        Map<UUID, Integer> conteoPreguntas = new HashMap<>();
        for (Object[] fila : actividades.contarPreguntasPorActividades(actividadIds)) {
            conteoPreguntas.put((UUID) fila[0], ((Number) fila[1]).intValue());
        }

        Set<UUID> conIntentos = new HashSet<>(intentos.findActividadIdsConIntentos(actividadIds));
        return new ContextoSalida(modelosMap, unidadesMap, conteoPreguntas, conIntentos);
    }

    private ActividadOut salida(Actividad actividad, ContextoSalida ctx, boolean detalle) {
        ModeloInfo modeloInfo = actividad.getModeloId() != null
                ? ctx.modelosPorId().get(actividad.getModeloId())
                : null;
        UnidadAnatomica unidad = ctx.unidadesPorId().get(actividad.getUnidadId());
        String nombreUnidad = modeloInfo != null ? modeloInfo.nombre() : (unidad != null ? unidad.getNombre() : "Ojo humano");
        String slugUnidad = modeloInfo != null ? modeloInfo.slug() : (unidad != null ? unidad.getSlug() : "ojo-humano");

        List<ActividadOut.EstructuraOut> estructurasOut = detalle
                ? actividad.getEstructuras().stream()
                        .sorted(Comparator.comparingInt(EstructuraAnatomica::getOrden))
                        .map(e -> new ActividadOut.EstructuraOut(e.getId(), e.getNombre()))
                        .toList()
                : List.of();
        int cantidadPreguntas = detalle
                ? actividad.getPreguntas().size()
                : ctx.preguntasPorActividad().getOrDefault(actividad.getId(), 0);
        boolean tieneIntentos = ctx.actividadesConIntentos().contains(actividad.getId());
        boolean puedeEditar = Actividad.ESTADO_BORRADOR.equals(actividad.getEstado()) && !tieneIntentos;

        List<ActividadOut.PreguntaOut> preguntasOut = detalle
                ? actividad.getPreguntas().stream()
                        .sorted(Comparator.comparingInt(Pregunta::getOrden))
                        .map(p -> new ActividadOut.PreguntaOut(
                                p.getId(),
                                p.getTipo(),
                                p.getEnunciado(),
                                p.getExplicacion(),
                                p.getPuntos(),
                                p.getOrden(),
                                p.isSeleccionMultiple(),
                                p.getOpciones().stream()
                                        .sorted(Comparator.comparingInt(OpcionRespuesta::getOrden))
                                        .map(o -> new ActividadOut.OpcionOut(
                                                o.getId(), o.getTexto(), o.getOrden(), o.isCorrecta()))
                                        .toList()))
                        .toList()
                : List.of();

        return new ActividadOut(
                actividad.getId(),
                actividad.getTitulo(),
                actividad.getDescripcion(),
                actividad.getEstado(),
                actividad.getTipoPractica(),
                actividad.getModo(),
                actividad.getUnidadId(),
                actividad.getModeloId(),
                nombreUnidad,
                slugUnidad,
                estructurasOut,
                cantidadPreguntas,
                0,
                tieneIntentos,
                puedeEditar,
                true,
                actividad.getDocenteId(),
                actividad.getVersion(),
                actividad.getCreadoEn(),
                actividad.getActualizadoEn(),
                preguntasOut);
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
