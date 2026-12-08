package cl.anatomix.service.impl;

import cl.anatomix.config.PapeleraD18Properties;
import cl.anatomix.dto.CursoIn;
import cl.anatomix.dto.CursoOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.AuditoriaPapeleraCurso;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.CursoActividad;
import cl.anatomix.entity.CursoModelo;
import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.InscripcionCurso;
import cl.anatomix.entity.InvitacionCurso;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.RecursoCurso;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.AuditoriaPapeleraCursoRepository;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.CursoActividadRepository;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.InscripcionCursoRepository;
import cl.anatomix.repository.InvitacionCursoRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.RecursoCursoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.security.CodigosInvitacion;
import cl.anatomix.service.CursoService;
import cl.anatomix.service.MotorPreguntasService;
import java.time.Instant;
import java.util.ArrayList;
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
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA de {@link CursoService}.
 *
 * <p>Verifica rol {@code DOCENTE} vigente y propiedad del curso en cada operación, consulta conteos
 * de inscritos por lotes en los listados paginados, coordina invitaciones activas al publicar o
 * despublicar, y utiliza bloqueo pesimista ({@code bloquearPorId}) al restaurar para serializar
 * la recuperación docente frente a la purga diferida D18.
 */
@Service
@Transactional(readOnly = true)
public class CursoServiceImpl implements CursoService {
    private static final int MAX_REINTENTOS_INVITACION = 12;

    private final CursoRepository cursos;
    private final UsuarioRepository usuarios;
    private final UnidadAnatomicaRepository unidades;
    private final ModeloAnatomicoRepository modelos;
    private final EstructuraAnatomicaRepository estructurasRepo;
    private final RecursoCursoRepository recursosCurso;
    private final CursoActividadRepository cursoActividades;
    private final ActividadRepository actividades;
    private final MotorPreguntasService motorPreguntas;
    private final InvitacionCursoRepository invitaciones;
    private final InscripcionCursoRepository inscripciones;
    private final AuditoriaPapeleraCursoRepository auditoriaPapelera;
    private final PapeleraD18Properties propiedadesPapelera;
    private final PoliticaPlazosCurso politicaPlazos;
    private final PoliticaProteccionAcademicaCurso politicaProteccion;

    public CursoServiceImpl(CursoRepository cursos, UsuarioRepository usuarios, UnidadAnatomicaRepository unidades,
            ModeloAnatomicoRepository modelos, EstructuraAnatomicaRepository estructurasRepo,
            RecursoCursoRepository recursosCurso, CursoActividadRepository cursoActividades,
            InvitacionCursoRepository invitaciones, InscripcionCursoRepository inscripciones,
            AuditoriaPapeleraCursoRepository auditoriaPapelera, PapeleraD18Properties propiedadesPapelera,
            ActividadRepository actividades, MotorPreguntasService motorPreguntas,
            PoliticaPlazosCurso politicaPlazos, PoliticaProteccionAcademicaCurso politicaProteccion) {
        this.cursos = cursos;
        this.usuarios = usuarios;
        this.unidades = unidades;
        this.modelos = modelos;
        this.estructurasRepo = estructurasRepo;
        this.recursosCurso = recursosCurso;
        this.cursoActividades = cursoActividades;
        this.actividades = actividades;
        this.motorPreguntas = motorPreguntas;
        this.invitaciones = invitaciones;
        this.inscripciones = inscripciones;
        this.auditoriaPapelera = auditoriaPapelera;
        this.propiedadesPapelera = propiedadesPapelera;
        this.politicaPlazos = politicaPlazos;
        this.politicaProteccion = politicaProteccion;
    }

    /** {@inheritDoc} */
    @Override
    public PageDto<CursoOut> propios(UUID actor, String q, String estado, Pageable pagina) {
        docente(actor);
        if (estado != null && !estado.isBlank()
                && !Set.of(Curso.BORRADOR, Curso.PUBLICADO, Curso.FINALIZADO).contains(estado)) {
            throw error(HttpStatus.BAD_REQUEST, "Estado de filtro inválido.");
        }
        return mapearPagina(cursos.buscarActivos(
                actor, limpiar(q), estado == null ? "" : estado, politicaPlazos.ahora(), pagina));
    }

    /** {@inheritDoc} */
    @Override
    public PageDto<CursoOut> papelera(UUID actor, String q, Pageable pagina) {
        docente(actor);
        return mapearPagina(cursos.buscarEliminados(actor, limpiar(q), pagina));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public CursoOut crear(UUID actor, CursoIn entrada) {
        docente(actor);
        if (entrada.version() != 0) throw error(HttpStatus.BAD_REQUEST, "La versión inicial debe ser cero.");
        Curso nuevo = new Curso(actor, entrada.nombre(), entrada.descripcion(), entrada.duracionSemanas());
        duplicado(actor, nuevo.getNombre(), nuevo.getId());
        anatomia(actor, nuevo, entrada, false);
        return guardar(nuevo);
    }

    /** {@inheritDoc} */
    @Override
    public CursoOut detalle(UUID actor, UUID id) {
        docente(actor);
        Curso curso = propioActivo(actor, id);
        return salida(curso, contarInscritos(curso.getId()));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public CursoOut editar(UUID actor, UUID id, CursoIn entrada) {
        docente(actor);
        Curso curso = propioActivoBloqueado(actor, id);
        version(curso, entrada.version());
        duplicado(actor, entrada.nombre().trim(), id);
        boolean cambiaDuracion = !Objects.equals(curso.getDuracionSemanas(), entrada.duracionSemanas());
        boolean cambiaAnatomia = cambioEnAnatomia(curso, entrada.seleccionesAnatomicas());
        Instant nuevaFechaFinGeneral = curso.getFechaFinGeneral();
        if (cambiaDuracion) {
            nuevaFechaFinGeneral = politicaProteccion.validarYCalcularNuevaFechaFin(curso, entrada.duracionSemanas());
        }
        if (cambiaAnatomia) {
            politicaProteccion.validarCambioAnatomia(curso);
        }
        curso.editar(actor, entrada.nombre(), entrada.descripcion(), entrada.duracionSemanas());
        if (cambiaDuracion && curso.getPrimeraPublicacionEn() != null) {
            curso.actualizarFechaFinGeneral(nuevaFechaFinGeneral);
        }
        if (cambiaAnatomia) {
            anatomia(actor, curso, entrada, true);
            limpiarAnatomiaHuerfanaEnRecursos(actor, curso);
        }
        return guardar(curso);
    }

    /**
     * {@inheritDoc}
     *
     * <p>Genera o revoca invitaciones activas dentro de la misma transacción que actualiza el estado.
     */
    @Override
    @Transactional
    public CursoOut cambiarEstado(UUID actor, UUID id, long version, String estado) {
        docente(actor);
        if (!Set.of(Curso.BORRADOR, Curso.PUBLICADO).contains(estado)) {
            throw error(HttpStatus.BAD_REQUEST, "Estado no admitido.");
        }
        // Bloqueo pesimista sobre el curso para serializar inscripciones concurrentes y cambios de estado.
        Curso curso = propioActivoBloqueado(actor, id);
        version(curso, version);
        if (curso.getEstado().equals(estado)) throw error(HttpStatus.CONFLICT, "El curso ya tiene ese estado.");
        if (Curso.BORRADOR.equals(estado)) {
            politicaProteccion.validarRegresoABorrador(curso);
        }
        if (Curso.PUBLICADO.equals(estado) && curso.usaReglaEducativaNueva()) {
            ReglasEducativasPracticas.validarCompletas(curso, cursoActividades, motorPreguntas);
            ReglasEducativasExamen.validarCompleto(
                    actividades.findExamenActivoPorCurso(curso.getId()).orElse(null), motorPreguntas);
        }
        curso.cambiarEstado(actor, estado);
        if (Curso.PUBLICADO.equals(estado)) {
            curso.registrarPrimeraPublicacionSiAusente(politicaPlazos.ahora());
        }
        CursoOut guardado = guardar(curso);
        if (Curso.PUBLICADO.equals(estado)) {
            if (!politicaPlazos.estaFinalizadoGeneral(curso)) {
                asegurarInvitacionActiva(actor, curso.getId());
            } else {
                revocarInvitacionesActivas(actor, curso.getId(), InvitacionCurso.MOTIVO_CURSO_EN_BORRADOR);
            }
        } else {
            revocarInvitacionesActivas(actor, curso.getId(), InvitacionCurso.MOTIVO_CURSO_EN_BORRADOR);
        }
        return guardado;
    }

    /**
     * {@inheritDoc}
     *
     * <p>Revoca invitaciones activas, aplica la baja lógica y persiste {@link AuditoriaPapeleraCurso}
     * en una transacción atómica.
     */
    @Override
    @Transactional
    public void eliminar(UUID actor, UUID id, long version) {
        docente(actor);
        Curso curso = propioActivoBloqueado(actor, id);
        version(curso, version);
        politicaProteccion.validarEnvioAPapelera(curso);
        // D18: revoca invitaciones activas y conserva inscripciones durante el período de papelera (168 h).
        revocarInvitacionesActivas(actor, curso.getId(), InvitacionCurso.MOTIVO_CURSO_ELIMINADO);
        curso.eliminar(actor);
        guardar(curso);
        auditoriaPapelera.save(AuditoriaPapeleraCurso.porUsuario(
                curso.getId(),
                curso.getDocenteId(),
                curso.getNombre(),
                AuditoriaPapeleraCurso.ACCION_ENVIADO,
                actor,
                curso.getEliminadoEn(),
                "Curso enviado a papelera por el docente. Retención D18: "
                        + propiedadesPapelera.getRetencionHoras() + " h."));
    }

    /**
     * {@inheritDoc}
     *
     * <p>Adquiere bloqueo pesimista {@code bloquearPorId} sobre el curso para evitar condiciones de
     * carrera con {@code PurgaPapeleraServiceImpl}.
     */
    @Override
    @Transactional
    public CursoOut restaurar(UUID actor, UUID id, long version) {
        docente(actor);
        // Bloqueo pesimista para serializar restauración docente frente a la purga automática D18.
        Curso curso = cursos.bloquearPorId(id)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (!curso.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "Curso ajeno.");
        }
        if (!Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.CONFLICT, "El curso no está en la papelera.");
        }
        version(curso, version);
        Instant eliminadoEn = curso.getEliminadoEn();
        if (eliminadoEn == null || !Instant.now().isBefore(eliminadoEn.plus(propiedadesPapelera.retencion()))) {
            throw error(HttpStatus.CONFLICT,
                    "El plazo de 7 días (168 horas) para restaurar este curso ya venció y quedó pendiente de eliminación definitiva.");
        }
        duplicado(actor, curso.getNombre(), id);
        // D18: restaurar devuelve íntegramente a BORRADOR sin reactivar invitaciones previas.
        curso.restaurar(actor);
        CursoOut restaurado = guardar(curso);
        auditoriaPapelera.save(AuditoriaPapeleraCurso.porUsuario(
                curso.getId(),
                curso.getDocenteId(),
                curso.getNombre(),
                AuditoriaPapeleraCurso.ACCION_RESTAURADO,
                actor,
                eliminadoEn,
                "Curso restaurado a BORRADOR dentro del plazo D18 sin reactivar invitaciones."));
        return restaurado;
    }

    private void docente(UUID actor) {
        boolean vigente = usuarios.findById(actor).filter(Usuario::estaActivo)
                .map(u -> u.getRoles().contains("DOCENTE")).orElse(false);
        if (!vigente) throw error(HttpStatus.FORBIDDEN, "Se requiere acceso docente vigente.");
    }

    /** Valida contra la base de datos modelos existentes/disponibles, sin duplicados, y estructuras pertenecientes a cada modelo. */
    private void anatomia(UUID actor, Curso curso, CursoIn entrada, boolean validarPracticas) {
        List<CursoIn.SeleccionAnatomica> pedidas = entrada.seleccionesAnatomicas();
        if (pedidas == null || pedidas.isEmpty()) {
            if (validarPracticas) {
                validarPracticasAnteCambioAnatomia(curso.getId(), List.of());
            }
            curso.configurarAnatomia(actor, List.of());
            return;
        }
        Set<UUID> modeloIds = new LinkedHashSet<>();
        Set<UUID> todosEstructuraIds = new HashSet<>();
        for (CursoIn.SeleccionAnatomica sel : pedidas) {
            if (sel == null || sel.modeloId() == null) {
                throw error(HttpStatus.BAD_REQUEST, "Indica el modelo anatómico.");
            }
            if (!modeloIds.add(sel.modeloId())) {
                throw error(HttpStatus.BAD_REQUEST, "No puedes repetir el mismo modelo anatómico en el curso.");
            }
            if (sel.estructuraIds() == null) {
                throw error(HttpStatus.BAD_REQUEST, "Indica la lista de estructuras del modelo.");
            }
            Set<UUID> vistas = new HashSet<>();
            for (UUID estructuraId : sel.estructuraIds()) {
                if (estructuraId == null) {
                    throw error(HttpStatus.BAD_REQUEST, "El identificador de estructura no puede ser nulo.");
                }
                if (!vistas.add(estructuraId)) {
                    throw error(HttpStatus.BAD_REQUEST, "No puedes repetir estructuras dentro del mismo modelo.");
                }
                todosEstructuraIds.add(estructuraId);
            }
        }

        Map<UUID, ModeloAnatomico> modelosPorId = modelos.findAllById(modeloIds).stream()
                .collect(Collectors.toMap(ModeloAnatomico::getId, Function.identity()));
        Set<UUID> unidadIds = modelosPorId.values().stream()
                .map(ModeloAnatomico::getUnidadId).collect(Collectors.toSet());
        Map<UUID, UnidadAnatomica> unidadesPorId = unidadIds.isEmpty()
                ? Map.of()
                : unidades.findAllById(unidadIds).stream()
                        .collect(Collectors.toMap(UnidadAnatomica::getId, Function.identity()));
        Map<UUID, EstructuraAnatomica> estructurasPorId = todosEstructuraIds.isEmpty()
                ? Map.of()
                : estructurasRepo.findAllById(todosEstructuraIds).stream()
                        .collect(Collectors.toMap(EstructuraAnatomica::getId, Function.identity()));

        List<Curso.SeleccionConfigurada> configuradas = new ArrayList<>(pedidas.size());
        for (int i = 0; i < pedidas.size(); i++) {
            CursoIn.SeleccionAnatomica sel = pedidas.get(i);
            ModeloAnatomico modelo = modelosPorId.get(sel.modeloId());
            if (modelo == null || !modelo.estaUtilizable()) {
                throw error(HttpStatus.BAD_REQUEST, "Alguno de los modelos anatómicos no existe o no está disponible.");
            }
            UnidadAnatomica unidad = unidadesPorId.get(modelo.getUnidadId());
            if (unidad == null || !UnidadAnatomica.DISPONIBLE.equals(unidad.getEstado())) {
                throw error(HttpStatus.BAD_REQUEST, "La unidad anatómica del modelo seleccionado no está disponible.");
            }
            Set<EstructuraAnatomica> estructurasModelo = new HashSet<>();
            for (UUID estructuraId : sel.estructuraIds()) {
                EstructuraAnatomica estructura = estructurasPorId.get(estructuraId);
                if (estructura == null || !estructura.getModeloId().equals(modelo.getId())) {
                    throw error(HttpStatus.BAD_REQUEST, "Alguna estructura no existe o no pertenece al modelo seleccionado.");
                }
                estructurasModelo.add(estructura);
            }
            configuradas.add(new Curso.SeleccionConfigurada(modelo.getId(), i, estructurasModelo));
        }
        if (validarPracticas) {
            validarPracticasAnteCambioAnatomia(curso.getId(), configuradas);
        }
        curso.configurarAnatomia(actor, configuradas);
    }

    /** Impide retirar modelos o estructuras del curso si hay prácticas activas vinculadas a ellos. */
    private void validarPracticasAnteCambioAnatomia(UUID cursoId, List<Curso.SeleccionConfigurada> nuevas) {
        List<CursoActividad> practicas = cursoActividades.findActivasPorCurso(cursoId);
        if (practicas.isEmpty()) return;
        Map<UUID, Set<UUID>> estructurasPorModelo = new HashMap<>();
        for (Curso.SeleccionConfigurada sel : nuevas) {
            Set<UUID> ids = sel.estructuras().stream().map(EstructuraAnatomica::getId).collect(Collectors.toSet());
            estructurasPorModelo.put(sel.modeloId(), ids);
        }
        List<String> afectadasPorModelo = new ArrayList<>();
        List<String> afectadasPorEstructura = new ArrayList<>();
        for (CursoActividad vinculo : practicas) {
            Actividad practica = vinculo.getActividad();
            UUID modeloId = practica.getModeloId();
            if (modeloId == null) continue;
            Set<UUID> permitidas = estructurasPorModelo.get(modeloId);
            if (permitidas == null) {
                afectadasPorModelo.add(practica.getTitulo());
            } else if (!practica.getEstructuras().isEmpty()) {
                boolean faltaEstructura = practica.getEstructuras().stream()
                        .anyMatch(e -> !permitidas.contains(e.getId()));
                if (faltaEstructura) {
                    afectadasPorEstructura.add(practica.getTitulo());
                }
            }
        }
        if (!afectadasPorModelo.isEmpty()) {
            throw error(HttpStatus.CONFLICT,
                    "No puedes retirar un modelo anatómico vinculado a prácticas activas del curso ("
                            + String.join(", ", afectadasPorModelo) + "). Edita o retira esas prácticas primero.");
        }
        if (!afectadasPorEstructura.isEmpty()) {
            throw error(HttpStatus.CONFLICT,
                    "No puedes quitar estructuras vinculadas a prácticas activas del curso ("
                            + String.join(", ", afectadasPorEstructura) + "). Edita o retira esas prácticas primero.");
        }
    }

    /** Desvincula modelos o estructuras retirados del curso en sus materiales y videos activos. */
    private void limpiarAnatomiaHuerfanaEnRecursos(UUID actor, Curso curso) {
        List<RecursoCurso> vinculados = recursosCurso.findActivosConAnatomiaPorCurso(curso.getId());
        if (vinculados.isEmpty()) return;
        Map<UUID, Set<UUID>> estructurasPorModelo = curso.getModelos().stream()
                .collect(Collectors.toMap(
                        CursoModelo::getModeloId,
                        cm -> cm.getEstructuras().stream().map(EstructuraAnatomica::getId).collect(Collectors.toSet())));
        for (RecursoCurso recurso : vinculados) {
            UUID modeloId = recurso.getModeloId();
            if (modeloId == null) continue;
            Set<UUID> estructurasValidas = estructurasPorModelo.get(modeloId);
            if (estructurasValidas == null) {
                recurso.limpiarAnatomia(actor);
            } else if (recurso.getEstructuraId() != null && !estructurasValidas.contains(recurso.getEstructuraId())) {
                recurso.limpiarEstructura(actor);
            }
        }
    }

    private Curso propioActivo(UUID actor, UUID id) {
        Curso curso = cursos.findById(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (!curso.getDocenteId().equals(actor)) throw error(HttpStatus.FORBIDDEN, "Curso ajeno.");
        if (Curso.ELIMINADO.equals(curso.getEstado())) throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        return curso;
    }

    private Curso propioActivoBloqueado(UUID actor, UUID id) {
        Curso curso = cursos.bloquearPorId(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (!curso.getDocenteId().equals(actor)) throw error(HttpStatus.FORBIDDEN, "Curso ajeno.");
        if (Curso.ELIMINADO.equals(curso.getEstado())) throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        return curso;
    }

    private boolean cambioEnAnatomia(Curso curso, List<CursoIn.SeleccionAnatomica> pedidas) {
        Map<UUID, Set<UUID>> actual = new HashMap<>();
        for (CursoModelo cm : curso.getModelos()) {
            Set<UUID> ids = cm.getEstructuras().stream().map(EstructuraAnatomica::getId).collect(Collectors.toSet());
            actual.put(cm.getModeloId(), ids);
        }
        if (pedidas == null || pedidas.isEmpty()) {
            return !actual.isEmpty();
        }
        Map<UUID, Set<UUID>> nueva = new HashMap<>();
        for (CursoIn.SeleccionAnatomica sel : pedidas) {
            if (sel == null || sel.modeloId() == null || sel.estructuraIds() == null) {
                return true;
            }
            if (nueva.containsKey(sel.modeloId())) {
                return true;
            }
            Set<UUID> ids = new HashSet<>();
            for (UUID eId : sel.estructuraIds()) {
                if (eId == null || !ids.add(eId)) {
                    return true;
                }
            }
            nueva.put(sel.modeloId(), ids);
        }
        return !actual.equals(nueva);
    }

    private void version(Curso curso, long version) {
        if (curso.getVersion() != version) throw error(HttpStatus.CONFLICT, "El curso cambió; actualiza la vista.");
    }

    private void duplicado(UUID actor, String nombre, UUID id) {
        if (cursos.existsByDocenteIdAndNombreIgnoreCaseAndEstadoNotAndIdNot(actor, nombre.trim(), Curso.ELIMINADO, id)) {
            throw error(HttpStatus.CONFLICT, "Ya tienes un curso activo con ese nombre.");
        }
    }

    private CursoOut guardar(Curso curso) {
        try {
            Curso guardado = cursos.saveAndFlush(curso);
            return salida(guardado, contarInscritos(guardado.getId()),
                    politicaProteccion.tieneHistorialAcademico(guardado.getId()));
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "El curso cambió; actualiza la vista.");
        } catch (DataIntegrityViolationException ex) {
            throw error(HttpStatus.CONFLICT, "Ya tienes un curso activo con ese nombre.");
        }
    }

    private PageDto<CursoOut> mapearPagina(Page<Curso> pagina) {
        List<UUID> ids = pagina.getContent().stream().map(Curso::getId).toList();
        Map<UUID, Long> inscritosPorCurso = new HashMap<>();
        if (!ids.isEmpty()) {
            for (Object[] fila : inscripciones.contarActivasPorCursos(ids)) {
                inscritosPorCurso.put((UUID) fila[0], ((Number) fila[1]).longValue());
            }
        }
        Set<UUID> conHistorial = politicaProteccion.cursosConHistorialAcademico(ids);
        return PageDto.de(pagina.map(c -> salida(c,
                inscritosPorCurso.getOrDefault(c.getId(), 0L),
                conHistorial.contains(c.getId()))));
    }

    private long contarInscritos(UUID cursoId) {
        return inscripciones.countByCursoIdAndEstado(cursoId, InscripcionCurso.ACTIVA);
    }

    private void asegurarInvitacionActiva(UUID actor, UUID cursoId) {
        if (invitaciones.findByCursoIdAndEstado(cursoId, InvitacionCurso.ACTIVA).isPresent()) {
            return;
        }
        for (int intento = 0; intento < MAX_REINTENTOS_INVITACION; intento++) {
            String codigo = CodigosInvitacion.generar();
            String digest = CodigosInvitacion.sha256(codigo);
            if (!invitaciones.existsByCodigoSha256(digest)) {
                invitaciones.saveAndFlush(new InvitacionCurso(cursoId, codigo, digest, actor, null));
                return;
            }
        }
        throw error(HttpStatus.INTERNAL_SERVER_ERROR, "No se pudo generar un código único de invitación.");
    }

    private void revocarInvitacionesActivas(UUID actor, UUID cursoId, String motivo) {
        List<InvitacionCurso> activas = invitaciones.findAllByCursoIdAndEstado(cursoId, InvitacionCurso.ACTIVA);
        if (activas.isEmpty()) return;
        for (InvitacionCurso inv : activas) {
            inv.revocar(actor, motivo);
        }
        invitaciones.saveAll(activas);
        invitaciones.flush();
    }

    private CursoOut salida(Curso c, long cantidadInscritos) {
        return salida(c, cantidadInscritos, politicaProteccion.tieneHistorialAcademico(c.getId()));
    }

    private CursoOut salida(Curso c, long cantidadInscritos, boolean tieneHistorial) {
        List<CursoOut.SeleccionAnatomica> selecciones = c.getModelos().stream()
                .sorted(Comparator.comparingInt(CursoModelo::getOrden).thenComparing(CursoModelo::getModeloId))
                .map(cm -> new CursoOut.SeleccionAnatomica(
                        cm.getModeloId(),
                        cm.getEstructuras().stream()
                                .sorted(Comparator.comparingInt(EstructuraAnatomica::getOrden))
                                .map(EstructuraAnatomica::getId)
                                .toList()))
                .toList();
        Instant expiraEn = Curso.ELIMINADO.equals(c.getEstado()) && c.getEliminadoEn() != null
                ? c.getEliminadoEn().plus(propiedadesPapelera.retencion())
                : null;
        boolean restauracionVencida = expiraEn != null && !politicaPlazos.ahora().isBefore(expiraEn);
        boolean finalizado = politicaPlazos.estaFinalizadoGeneral(c);
        String estadoEfectivo = politicaPlazos.estadoEfectivo(c);
        Instant fechaLimiteGeneral = politicaPlazos.fechaLimiteGeneral(c);
        PoliticaProteccionAcademicaCurso.EstadoProteccion proteccion =
                politicaProteccion.evaluar(c, cantidadInscritos, tieneHistorial);
        return new CursoOut(c.getId(), c.getNombre(), c.getDescripcion(), estadoEfectivo, c.getDocenteId(),
                c.getVersion(), c.getCreadoEn(), c.getActualizadoEn(), c.getEliminadoEn(), c.getRestauradoEn(),
                c.getDuracionSemanas(), selecciones, cantidadInscritos, expiraEn, restauracionVencida,
                c.getVersionReglaEducativa(), c.getPrimeraPublicacionEn(), fechaLimiteGeneral, finalizado,
                proteccion.tieneHistorialAcademico(), proteccion.puedeVolverABorrador(),
                proteccion.protegidoAcademicamente());
    }

    private String limpiar(String q) { return q == null || q.isBlank() ? "" : q.trim(); }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
