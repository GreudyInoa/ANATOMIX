package cl.anatomix.service;

import cl.anatomix.dto.EntregarEvaluacionIn;
import cl.anatomix.dto.GuardarRespuestasIn;
import cl.anatomix.dto.GuardarRespuestasOut;
import cl.anatomix.dto.PracticaUnificadaDtos;
import java.util.UUID;

/**
 * Contrato de servicio del módulo estudiantil para la práctica unificada de un curso publicado.
 *
 * <p>Consolida en un único intento las preguntas de todas las prácticas activas asociadas al curso
 * (excluyendo el examen final), exige rol {@code ESTUDIANTE} e inscripción activa, oculta claves
 * correctas durante el intento y calcula los puntajes determinísticamente en backend.
 */
public interface PracticaUnificadaService {

    /**
     * Consulta el resumen consolidado de preguntas, fuentes, historial unificado e historial previo
     * individual de la práctica del curso.
     *
     * @param actor identificador del estudiante autenticado.
     * @param cursoId identificador del curso inscrito.
     * @return resumen completo de disponibilidad e historial.
     * @throws org.springframework.web.server.ResponseStatusException 401 si la sesión no es vigente; 403 si no es estudiante inscrito o el curso no está publicado; 404 si el curso no existe.
     */
    PracticaUnificadaDtos.ResumenOut resumen(UUID actor, UUID cursoId);

    /**
     * Reanuda un intento unificado en curso o crea uno nuevo tomando la fotografía ordenada de preguntas activas.
     *
     * @param actor identificador del estudiante autenticado.
     * @param cursoId identificador del curso inscrito.
     * @return intento activo sin respuestas correctas ni explicaciones.
     * @throws org.springframework.web.server.ResponseStatusException 409 si el curso no tiene preguntas disponibles o existe un inicio concurrente; 401/403/404 por acceso o inexistencia.
     */
    PracticaUnificadaDtos.ActivoOut iniciarOReanudar(UUID actor, UUID cursoId);

    /**
     * Guarda avances parciales de respuestas sobre un intento unificado en estado {@code INICIADO}.
     *
     * @param actor identificador del estudiante propietario del intento.
     * @param cursoId identificador del curso inscrito.
     * @param intentoId identificador del intento activo.
     * @param entrada versión esperada y respuestas parciales.
     * @return confirmación de guardado con la nueva versión y total de preguntas respondidas.
     * @throws org.springframework.web.server.ResponseStatusException 400 por preguntas u opciones inválidas; 403 si el intento pertenece a otro usuario; 404 si no existe; 409 si ya fue entregado o existe conflicto de versión.
     */
    GuardarRespuestasOut guardarRespuestas(UUID actor, UUID cursoId, UUID intentoId, GuardarRespuestasIn entrada);

    /**
     * Entrega un intento unificado activo exigiendo todas las preguntas respondidas y califica en servidor.
     *
     * @param actor identificador del estudiante propietario del intento.
     * @param cursoId identificador del curso inscrito.
     * @param intentoId identificador del intento activo.
     * @param entrada versión esperada y respuestas completas del intento.
     * @return resultado global con puntaje, porcentaje y retroalimentación por pregunta.
     * @throws org.springframework.web.server.ResponseStatusException 400 si falta responder preguntas o alguna opción es inválida; 403 si no es propietario; 404 si no existe; 409 si ya fue entregado o cambió la versión.
     */
    PracticaUnificadaDtos.ResultadoOut entregar(UUID actor, UUID cursoId, UUID intentoId, EntregarEvaluacionIn entrada);

    /**
     * Consulta el resultado global y detalle por pregunta de un intento unificado ya entregado.
     *
     * @param actor identificador del estudiante propietario del intento.
     * @param cursoId identificador del curso inscrito.
     * @param intentoId identificador del intento entregado.
     * @return resultado global del intento con soluciones y explicaciones.
     * @throws org.springframework.web.server.ResponseStatusException 403 si no es propietario; 404 si no existe; 409 si el intento todavía no ha sido entregado.
     */
    PracticaUnificadaDtos.ResultadoOut resultado(UUID actor, UUID cursoId, UUID intentoId);
}
