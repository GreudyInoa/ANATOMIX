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
     * @param actor identificador del usuario autenticado.
     * @param actividadId identificador de la actividad o examen.
     * @param cursoId identificador del curso cuando se evalúa en contexto privado, o {@code null} para actividad pública.
     * @param soloExamen si es {@code true}, exige que la actividad sea el examen final del curso.
     * @return resumen con estado real, intentos restantes e historial.
     * @throws org.springframework.web.server.ResponseStatusException 401 si la sesión no es vigente; 403 si carece de acceso o inscripción activa; 404 si el recurso no existe.
     */
    EvaluacionResumenEstudianteOut resumen(UUID actor, UUID actividadId, UUID cursoId, boolean soloExamen);

    /**
     * Consulta el resumen e historial del examen final activo configurado en un curso inscrito.
     *
     * @param actor identificador del estudiante autenticado.
     * @param cursoId identificador del curso.
     * @return resumen e historial del examen final.
     * @throws org.springframework.web.server.ResponseStatusException 404 si el curso no tiene examen configurado; 401/403 si no cumple las reglas de acceso.
     */
    EvaluacionResumenEstudianteOut resumenExamenCurso(UUID actor, UUID cursoId);

    /**
     * Inicia o reanuda un intento para una actividad pública sin contexto de curso.
     *
     * @param actor identificador del usuario autenticado.
     * @param actividadId identificador de la actividad pública.
     * @return intento activo sin respuestas correctas ni explicaciones.
     */
    IntentoEvaluacionActivoOut iniciar(UUID actor, UUID actividadId);

    /**
     * Inicia un nuevo intento o reanuda el intento activo vigente en el contexto indicado sin exponer soluciones.
     *
     * @param actor identificador del usuario autenticado.
     * @param actividadId identificador de la actividad o examen.
     * @param cursoId identificador del curso o {@code null} para actividad pública.
     * @param soloExamen si es {@code true}, restringe la operación al examen final del curso.
     * @return intento activo con preguntas seguras y respuestas guardadas en borrador.
     * @throws org.springframework.web.server.ResponseStatusException 409 si la evaluación no tiene preguntas, se agotaron los intentos o existe un inicio concurrente; 401/403/404 por acceso o inexistencia.
     */
    IntentoEvaluacionActivoOut iniciarOReanudar(UUID actor, UUID actividadId, UUID cursoId, boolean soloExamen);

    /**
     * Inicia o reanuda el intento del examen final activo de un curso inscrito.
     *
     * @param actor identificador del estudiante autenticado.
     * @param cursoId identificador del curso.
     * @return intento activo del examen sin exponer claves correctas.
     * @throws org.springframework.web.server.ResponseStatusException 404 si el curso no tiene examen configurado; 409 si se alcanzó el máximo de intentos.
     */
    IntentoEvaluacionActivoOut iniciarOReanudarExamenCurso(UUID actor, UUID cursoId);

    /**
     * Persiste un borrador de respuestas para un intento aún en estado {@code INICIADO}.
     *
     * @param actor identificador del propietario del intento.
     * @param actividadId identificador de la actividad evaluada.
     * @param intentoId identificador del intento activo.
     * @param cursoId identificador del curso o {@code null} para actividad pública.
     * @param entrada versión esperada y respuestas parciales a guardar.
     * @return metadatos del guardado con la nueva versión del intento.
     * @throws org.springframework.web.server.ResponseStatusException 400 si alguna pregunta o alternativa no es válida; 403 si el intento no pertenece al actor o contexto; 404 si no existe; 409 si ya fue entregado, cambió la versión o venció el tiempo límite.
     */
    GuardarRespuestasOut guardarRespuestas(UUID actor, UUID actividadId, UUID intentoId, UUID cursoId,
            GuardarRespuestasIn entrada);

    /**
     * Entrega un intento activo de una actividad pública para corrección determinista en backend.
     *
     * @param actor identificador del propietario del intento.
     * @param actividadId identificador de la actividad pública.
     * @param intentoId identificador del intento activo.
     * @param entrada versión esperada y respuestas finales del estudiante.
     * @return resultado calificado y retroalimentación autorizada.
     */
    IntentoEvaluacionResultadoOut entregar(UUID actor, UUID actividadId, UUID intentoId, EntregarEvaluacionIn entrada);

    /**
     * Entrega un intento activo en su contexto (público o curso) para corrección determinista en backend.
     *
     * <p>Cuando el tiempo límite fue superado más allá del margen de gracia de red, evalúa el
     * último borrador guardado en servidor en lugar de las respuestas recibidas en la petición.
     *
     * @param actor identificador del propietario del intento.
     * @param actividadId identificador de la actividad o examen.
     * @param intentoId identificador del intento activo.
     * @param cursoId identificador del curso o {@code null} para actividad pública.
     * @param entrada versión esperada y respuestas finales enviadas.
     * @return resultado calificado, estado de aprobación y detalle por pregunta.
     * @throws org.springframework.web.server.ResponseStatusException 403 si el intento no corresponde al actor o contexto; 404 si no existe; 409 si ya fue entregado o existe conflicto de versión.
     */
    IntentoEvaluacionResultadoOut entregarEnContexto(UUID actor, UUID actividadId, UUID intentoId, UUID cursoId,
            EntregarEvaluacionIn entrada);

    /**
     * Consulta el resultado de un intento previamente entregado aplicando la política de visibilidad de soluciones.
     *
     * @param actor identificador del propietario del intento.
     * @param actividadId identificador de la actividad o examen.
     * @param intentoId identificador del intento entregado.
     * @param cursoId identificador del curso o {@code null} para actividad pública.
     * @return resultado del intento con soluciones visibles únicamente cuando corresponde.
     * @throws org.springframework.web.server.ResponseStatusException 403 si el intento no corresponde al actor o contexto; 404 si no existe; 409 si el intento todavía no ha sido entregado.
     */
    IntentoEvaluacionResultadoOut resultado(UUID actor, UUID actividadId, UUID intentoId, UUID cursoId);
}
