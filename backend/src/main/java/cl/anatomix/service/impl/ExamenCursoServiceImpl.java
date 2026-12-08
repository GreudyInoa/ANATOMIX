package cl.anatomix.service.impl;

import cl.anatomix.dto.ExamenConfigIn;
import cl.anatomix.dto.ExamenCursoOut;
import cl.anatomix.dto.PreguntaExamenUpdateIn;
import cl.anatomix.dto.PreguntaMotorIn;
import cl.anatomix.dto.PreguntaMotorOut;
import cl.anatomix.dto.ReordenarExamenPreguntasIn;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.Pregunta;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.ActividadRepository;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.CursoActividadRepository;
import cl.anatomix.repository.IntentoActividadRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.ExamenCursoService;
import cl.anatomix.service.MotorPreguntasService;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA de {@link ExamenCursoService} reutilizando {@link Actividad} (herencia
 * {@code JOINED}) y {@link MotorPreguntasService}.
 *
 * <p>Verifica rol {@code DOCENTE} vigente, propiedad del curso, bloqueo optimista {@code @Version}
 * y ausencia de entregas previas. Al eliminar o reordenar preguntas aplica renumeración en dos
 * fases (desplazamiento temporal {@code +500} + {@code flush}) para evitar colisiones con la
 * restricción única {@code UNIQUE(actividad_id, orden)} en PostgreSQL.
 */
@Service
@Transactional(readOnly = true)
public class ExamenCursoServiceImpl implements ExamenCursoService {
    private static final String TITULO_DEFECTO = "Examen final";
    private static final int TIEMPO_DEFECTO = 40;
    private static final int INTENTOS_DEFECTO = 1;
    private static final int APROBACION_DEFECTO = 70;
    private static final int MAX_PREGUNTAS_EXAMEN = 50;
    private static final int OFFSET_REORDEN_TEMP = 500;

    private final ActividadRepository actividades;
    private final CursoRepository cursos;
    private final CursoActividadRepository cursoActividades;
    private final IntentoActividadRepository intentos;
    private final UsuarioRepository usuarios;
    private final MotorPreguntasService motorPreguntas;
    private final PoliticaProteccionAcademicaCurso politicaProteccion;

    public ExamenCursoServiceImpl(
            ActividadRepository actividades,
            CursoRepository cursos,
            CursoActividadRepository cursoActividades,
            IntentoActividadRepository intentos,
            UsuarioRepository usuarios,
            MotorPreguntasService motorPreguntas,
            PoliticaProteccionAcademicaCurso politicaProteccion) {
        this.actividades = actividades;
        this.cursos = cursos;
        this.cursoActividades = cursoActividades;
        this.intentos = intentos;
        this.usuarios = usuarios;
        this.motorPreguntas = motorPreguntas;
        this.politicaProteccion = politicaProteccion;
    }

    /** {@inheritDoc} */
    @Override
    public ExamenCursoOut obtener(UUID actor, UUID cursoId) {
        docenteVigente(actor);
        cursoPropioActivo(actor, cursoId);
        return actividades.findExamenActivoPorCurso(cursoId)
                .map(this::salida)
                .orElseGet(() -> salidaPorDefecto(cursoId));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public ExamenCursoOut guardarConfiguracion(UUID actor, UUID cursoId, ExamenConfigIn entrada) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        politicaProteccion.validarModificacionExamen(curso);
        if (curso.usaPracticasPorModelo()) {
            ReglasEducativasPracticas.validarCompletas(curso, cursoActividades, motorPreguntas);
        }
        validarConfiguracion(entrada);

        Actividad examen = actividades.findExamenActivoPorCurso(curso.getId()).orElse(null);
        if (examen == null) {
            if (entrada.version() != 0) {
                throw error(HttpStatus.CONFLICT,
                        "La configuración del examen cambió; recarga la vista e inténtalo nuevamente.");
            }
            examen = Actividad.crearExamenParaCurso(
                    actor,
                    curso.getId(),
                    entrada.titulo(),
                    entrada.instrucciones(),
                    entrada.tiempoLimiteMinutos(),
                    entrada.intentosPermitidos(),
                    entrada.porcentajeAprobacion());
            return salida(guardarExamen(examen));
        }

        verificarPropiedadYEditabilidad(actor, examen, entrada.version());
        examen.editarExamen(
                actor,
                entrada.titulo(),
                entrada.instrucciones(),
                entrada.tiempoLimiteMinutos(),
                entrada.intentosPermitidos(),
                entrada.porcentajeAprobacion());
        return salida(guardarExamen(examen));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public ExamenCursoOut agregarPregunta(UUID actor, UUID cursoId, PreguntaMotorIn entrada) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        politicaProteccion.validarModificacionExamen(curso);
        if (curso.usaPracticasPorModelo()) {
            ReglasEducativasPracticas.validarCompletas(curso, cursoActividades, motorPreguntas);
        }
        motorPreguntas.validarPregunta(entrada);

        Actividad examen = actividades.findExamenActivoPorCurso(curso.getId()).orElse(null);
        if (examen == null) {
            examen = Actividad.crearExamenParaCurso(
                    actor,
                    curso.getId(),
                    TITULO_DEFECTO,
                    "",
                    TIEMPO_DEFECTO,
                    INTENTOS_DEFECTO,
                    APROBACION_DEFECTO);
            examen = guardarExamen(examen);
        } else {
            verificarPropiedadYEditabilidadSinVersion(actor, examen);
        }

        int maximo = curso.usaReglaEducativaNueva()
                ? ReglasEducativasExamen.PREGUNTAS_EXACTAS : MAX_PREGUNTAS_EXAMEN;
        if (examen.getPreguntas().size() >= maximo) {
            throw error(HttpStatus.BAD_REQUEST,
                    "El examen final admite un máximo de " + maximo + " preguntas.");
        }
        motorPreguntas.verificarEnunciadoUnicoEnActividad(examen, entrada.enunciado(), null);

        int siguienteOrden = examen.getPreguntas().stream()
                .mapToInt(Pregunta::getOrden)
                .max()
                .orElse(-1) + 1;
        Pregunta nueva = motorPreguntas.construirPregunta(entrada, siguienteOrden);
        examen.agregarPregunta(nueva, actor);
        return salida(guardarExamen(examen));
    }

    /**
     * {@inheritDoc}
     *
     * <p>Fuerza {@code flush()} al limpiar las opciones anteriores antes de persistir las nuevas.
     */
    @Override
    @Transactional
    public ExamenCursoOut editarPregunta(UUID actor, UUID cursoId, UUID preguntaId, PreguntaExamenUpdateIn entrada) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        politicaProteccion.validarModificacionExamen(curso);
        motorPreguntas.validarPregunta(entrada.pregunta());

        Actividad examen = examenExistente(cursoId);
        verificarPropiedadYEditabilidad(actor, examen, entrada.version());

        Pregunta pregunta = examen.getPreguntas().stream()
                .filter(p -> p.getId().equals(preguntaId))
                .findFirst()
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "La pregunta no pertenece al examen de este curso."));

        motorPreguntas.verificarEnunciadoUnicoEnActividad(examen, entrada.pregunta().enunciado(), preguntaId);

        pregunta.limpiarOpciones();
        actividades.flush();
        motorPreguntas.aplicarCambiosEnPregunta(pregunta, entrada.pregunta());
        examen.marcarActualizado(actor);
        return salida(guardarExamen(examen));
    }

    /**
     * {@inheritDoc}
     *
     * <p>Normaliza el orden en dos fases para respetar {@code UNIQUE(actividad_id, orden)}.
     */
    @Override
    @Transactional
    public ExamenCursoOut eliminarPregunta(UUID actor, UUID cursoId, UUID preguntaId, long version) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        politicaProteccion.validarModificacionExamen(curso);

        Actividad examen = examenExistente(cursoId);
        verificarPropiedadYEditabilidad(actor, examen, version);
        if (curso.usaReglaEducativaNueva() && Curso.PUBLICADO.equals(curso.getEstado())
                && examen.getPreguntas().size() <= ReglasEducativasExamen.PREGUNTAS_EXACTAS) {
            throw error(HttpStatus.CONFLICT,
                    "Pasa el curso a borrador antes de quitar preguntas del examen final.");
        }

        Pregunta objetivo = examen.getPreguntas().stream()
                .filter(p -> p.getId().equals(preguntaId))
                .findFirst()
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "La pregunta no pertenece al examen de este curso."));

        examen.getPreguntas().remove(objetivo);
        actividades.flush();

        List<Pregunta> restantes = examen.getPreguntas().stream()
                .sorted(Comparator.comparingInt(Pregunta::getOrden))
                .toList();
        normalizarOrdenSeguro(restantes);
        examen.marcarActualizado(actor);
        return salida(guardarExamen(examen));
    }

    /**
     * {@inheritDoc}
     *
     * <p>Aplica desplazamiento temporal y reasignación secuencial {@code 0..n-1} dentro de la transacción.
     */
    @Override
    @Transactional
    public ExamenCursoOut reordenarPreguntas(UUID actor, UUID cursoId, ReordenarExamenPreguntasIn entrada) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        politicaProteccion.validarModificacionExamen(curso);

        Actividad examen = examenExistente(cursoId);
        verificarPropiedadYEditabilidad(actor, examen, entrada.version());

        Set<UUID> idsUnicos = new LinkedHashSet<>();
        for (UUID id : entrada.preguntaIds()) {
            if (!idsUnicos.add(id)) {
                throw error(HttpStatus.BAD_REQUEST, "No puedes repetir preguntas al reordenar.");
            }
        }

        Map<UUID, Pregunta> porId = examen.getPreguntas().stream()
                .collect(Collectors.toMap(Pregunta::getId, Function.identity()));
        if (idsUnicos.size() != porId.size()) {
            throw error(HttpStatus.BAD_REQUEST,
                    "La lista de reordenamiento debe incluir todas las preguntas del examen.");
        }

        List<Pregunta> ordenadas = new ArrayList<>(idsUnicos.size());
        for (UUID id : idsUnicos) {
            Pregunta p = porId.get(id);
            if (p == null) {
                throw error(HttpStatus.BAD_REQUEST,
                        "Una de las preguntas indicadas no pertenece al examen de este curso.");
            }
            ordenadas.add(p);
        }

        normalizarOrdenSeguro(ordenadas);
        examen.marcarActualizado(actor);
        return salida(guardarExamen(examen));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public ExamenCursoOut finalizar(UUID actor, UUID cursoId, ExamenConfigIn entrada) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivo(actor, cursoId);
        validarConfiguracion(entrada);

        Actividad examen = actividades.findExamenActivoPorCurso(curso.getId()).orElse(null);
        if (curso.usaReglaEducativaNueva()) {
            ReglasEducativasPracticas.validarCompletas(curso, cursoActividades, motorPreguntas);
            ReglasEducativasExamen.validarCompleto(examen, motorPreguntas);
        } else if (examen == null || examen.getPreguntas().isEmpty()) {
            throw error(HttpStatus.BAD_REQUEST,
                    "Agrega al menos una pregunta al examen final antes de finalizar el curso.");
        }
        verificarPropiedadYEditabilidad(actor, examen, entrada.version());

        examen.editarExamen(
                actor,
                entrada.titulo(),
                entrada.instrucciones(),
                entrada.tiempoLimiteMinutos(),
                entrada.intentosPermitidos(),
                entrada.porcentajeAprobacion());
        // Finalizar valida y guarda toda la configuración sin publicar automáticamente el curso ni el examen.
        return salida(guardarExamen(examen));
    }

    /** Reasigna orden 0..n-1 en dos fases para evitar colisiones con UNIQUE(actividad_id, orden) en PostgreSQL. */
    private void normalizarOrdenSeguro(List<Pregunta> ordenadas) {
        if (ordenadas.isEmpty()) {
            return;
        }
        for (int i = 0; i < ordenadas.size(); i++) {
            ordenadas.get(i).actualizarOrden(OFFSET_REORDEN_TEMP + i);
        }
        actividades.flush();
        for (int i = 0; i < ordenadas.size(); i++) {
            ordenadas.get(i).actualizarOrden(i);
        }
        actividades.flush();
    }

    private void docenteVigente(UUID actor) {
        Usuario usuario = usuarios.findById(actor).filter(Usuario::estaActivo)
                .orElseThrow(() -> error(HttpStatus.UNAUTHORIZED, "La sesión no está vigente."));
        if (!usuario.getRoles().contains("DOCENTE")) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere acceso docente vigente.");
        }
    }

    private Curso cursoPropioActivo(UUID actor, UUID cursoId) {
        Curso curso = cursos.findById(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (!curso.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para acceder a este curso.");
        }
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        }
        return curso;
    }

    private Curso cursoPropioActivoBloqueado(UUID actor, UUID cursoId) {
        Curso curso = cursos.bloquearPorId(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (!curso.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para acceder a este curso.");
        }
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        }
        return curso;
    }

    private Actividad examenExistente(UUID cursoId) {
        return actividades.findExamenActivoPorCurso(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "El curso aún no tiene un examen final configurado."));
    }

    private void verificarPropiedadYEditabilidad(UUID actor, Actividad examen, long versionEsperada) {
        verificarPropiedadYEditabilidadSinVersion(actor, examen);
        if (examen.getVersion() != versionEsperada) {
            throw error(HttpStatus.CONFLICT,
                    "El examen cambió en otra sesión; recarga la vista e inténtalo nuevamente.");
        }
    }

    private void verificarPropiedadYEditabilidadSinVersion(UUID actor, Actividad examen) {
        if (!examen.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para modificar este examen.");
        }
        if (!Actividad.ESTADO_BORRADOR.equals(examen.getEstado())) {
            throw error(HttpStatus.CONFLICT, "Retira la publicación del examen antes de editarlo.");
        }
        if (intentos.existsByActividadId(examen.getId())) {
            throw error(HttpStatus.CONFLICT,
                    "El examen ya tiene intentos registrados y no puede modificarse.");
        }
    }

    private void validarConfiguracion(ExamenConfigIn entrada) {
        if (entrada.titulo() == null || entrada.titulo().isBlank() || entrada.titulo().indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, "Ingresa un título válido para el examen final.");
        }
        if (entrada.instrucciones() != null && entrada.instrucciones().indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, "Las instrucciones contienen caracteres inválidos.");
        }
        if (entrada.tiempoLimiteMinutos() != null
                && (entrada.tiempoLimiteMinutos() < 5 || entrada.tiempoLimiteMinutos() > 180)) {
            throw error(HttpStatus.BAD_REQUEST, "El límite de tiempo debe estar entre 5 y 180 minutos.");
        }
        if (entrada.intentosPermitidos() == null
                || entrada.intentosPermitidos() < 1 || entrada.intentosPermitidos() > 10) {
            throw error(HttpStatus.BAD_REQUEST, "Los intentos permitidos deben estar entre 1 y 10.");
        }
        if (entrada.porcentajeAprobacion() == null
                || entrada.porcentajeAprobacion() < 1 || entrada.porcentajeAprobacion() > 100) {
            throw error(HttpStatus.BAD_REQUEST, "El porcentaje mínimo de aprobación debe estar entre 1 y 100.");
        }
    }

    private Actividad guardarExamen(Actividad examen) {
        try {
            return actividades.saveAndFlush(examen);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT,
                    "El examen cambió en otra sesión; recarga la vista e inténtalo nuevamente.");
        } catch (DataIntegrityViolationException ex) {
            throw error(HttpStatus.CONFLICT,
                    "No se pudo guardar el examen por un conflicto de unicidad o concurrencia.");
        }
    }

    private ExamenCursoOut salida(Actividad examen) {
        boolean tieneIntentos = intentos.existsByActividadId(examen.getId());
        boolean puedeEditar = Actividad.ESTADO_BORRADOR.equals(examen.getEstado()) && !tieneIntentos;
        List<PreguntaMotorOut> preguntas = examen.getPreguntas().stream()
                .sorted(Comparator.comparingInt(Pregunta::getOrden))
                .map(p -> motorPreguntas.mapearSalida(p, true))
                .toList();
        BigDecimal puntajeTotal = motorPreguntas.calcularPuntajeMaximo(examen);

        return new ExamenCursoOut(
                examen.getId(),
                examen.getCursoId(),
                true,
                examen.getTitulo(),
                examen.getDescripcion(),
                examen.getEstado(),
                examen.getTiempoLimiteMinutos(),
                examen.getIntentosPermitidos() != null ? examen.getIntentosPermitidos() : INTENTOS_DEFECTO,
                examen.getPorcentajeAprobacion() != null ? examen.getPorcentajeAprobacion() : APROBACION_DEFECTO,
                preguntas.size(),
                puntajeTotal,
                tieneIntentos,
                puedeEditar,
                examen.getVersion(),
                examen.getCreadoEn(),
                examen.getActualizadoEn(),
                preguntas);
    }

    private ExamenCursoOut salidaPorDefecto(UUID cursoId) {
        return new ExamenCursoOut(
                null,
                cursoId,
                false,
                TITULO_DEFECTO,
                "",
                Actividad.ESTADO_BORRADOR,
                TIEMPO_DEFECTO,
                INTENTOS_DEFECTO,
                APROBACION_DEFECTO,
                0,
                BigDecimal.ZERO,
                false,
                true,
                0L,
                null,
                null,
                List.of());
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
