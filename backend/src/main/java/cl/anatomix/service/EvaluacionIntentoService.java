package cl.anatomix.service;

import cl.anatomix.dto.EntregarEvaluacionIn;
import cl.anatomix.dto.EvaluacionResumenEstudianteOut;
import cl.anatomix.dto.GuardarRespuestasIn;
import cl.anatomix.dto.GuardarRespuestasOut;
import cl.anatomix.dto.IntentoEvaluacionActivoOut;
import cl.anatomix.dto.IntentoEvaluacionResultadoOut;
import java.util.UUID;

/**
 * Contrato de servicio del módulo de evaluaciones estudiantiles para gestionar intentos de
 * actividades públicas, prácticas de curso y exámenes finales de curso.
 *
 * <p>Controla autorización por sesión o inscripción activa, límites de intentos y tiempo,
 * cierre automático por vencimiento, ocultación de claves mientras un intento sigue activo y
 * calificación determinista en servidor mediante {@link MotorPreguntasService}.
 */
public interface EvaluacionIntentoService {

    /**
     * Consulta el resumen, disponibilidad e historial de intentos de una evaluación en el contexto indicado.
     *
     * <p>Si existe un intento activo cuyo tiempo límite venció, lo cierra automáticamente antes de
     * calcular las métricas del resumen.
     *
     * @throws org.springframework.web.server.ResponseStatusException 401 si la sesión no es vigente; 403 si carece de acceso o inscripción activa; 404 si el recurso no existe.
     */
    EvaluacionResumenEstudianteOut resumen(UUID actor, UUID actividadId, UUID cursoId, boolean soloExamen);

    /**
     * Consulta el resumen e historial del examen final activo configurado en un curso inscrito.
     *
     * @throws org.springframework.web.server.ResponseStatusException 404 si el curso no tiene examen configurado; 401/403 si no cumple las reglas de acceso.
     */
    EvaluacionResumenEstudianteOut resumenExamenCurso(UUID actor, UUID cursoId);

    /** Inicia o reanuda un intento para una actividad pública sin contexto de curso. */
    IntentoEvaluacionActivoOut iniciar(UUID actor, UUID actividadId);

    /**
     * Inicia un nuevo intento o reanuda el intento activo vigente en el contexto indicado sin exponer soluciones.
     *
     * @throws org.springframework.web.server.ResponseStatusException 409 si la evaluación no tiene preguntas, se agotaron los intentos o existe un inicio concurrente; 401/403/404 por acceso o inexistencia.
     */
    IntentoEvaluacionActivoOut iniciarOReanudar(UUID actor, UUID actividadId, UUID cursoId, boolean soloExamen);

    /**
     * Inicia o reanuda el intento del examen final activo de un curso inscrito.
     *
     * @throws org.springframework.web.server.ResponseStatusException 404 si el curso no tiene examen configurado; 409 si se alcanzó el máximo de intentos.
     */
    IntentoEvaluacionActivoOut iniciarOReanudarExamenCurso(UUID actor, UUID cursoId);

    /**
     * Persiste un borrador de respuestas para un intento aún en estado {@code INICIADO}.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si alguna pregunta o alternativa no es válida; 403 si el intento no pertenece al actor o contexto; 404 si no existe; 409 si ya fue entregado, cambió la versión o venció el tiempo límite.
     */
    GuardarRespuestasOut guardarRespuestas(UUID actor, UUID actividadId, UUID intentoId, UUID cursoId,
            GuardarRespuestasIn entrada);

    /** Entrega un intento activo de una actividad pública para corrección determinista en backend. */
    IntentoEvaluacionResultadoOut entregar(UUID actor, UUID actividadId, UUID intentoId, EntregarEvaluacionIn entrada);

    /**
     * Entrega un intento activo en su contexto (público o curso) para corrección determinista en backend.
     *
     * <p>Cuando el tiempo límite fue superado más allá del margen de gracia de red, evalúa el
     * último borrador guardado en servidor en lugar de las respuestas recibidas en la petición.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si el intento no corresponde al actor o contexto; 404 si no existe; 409 si ya fue entregado o existe conflicto de versión.
     */
    IntentoEvaluacionResultadoOut entregarEnContexto(UUID actor, UUID actividadId, UUID intentoId, UUID cursoId,
            EntregarEvaluacionIn entrada);

    /**
     * Consulta el resultado de un intento previamente entregado aplicando la política de visibilidad de soluciones.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si el intento no corresponde al actor o contexto; 404 si no existe; 409 si el intento todavía no ha sido entregado.
     */
    IntentoEvaluacionResultadoOut resultado(UUID actor, UUID actividadId, UUID intentoId, UUID cursoId);
}
