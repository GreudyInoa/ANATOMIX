package cl.anatomix.service;

import cl.anatomix.dto.CursoEstudianteOut;
import cl.anatomix.dto.InscripcionCursoOut;
import cl.anatomix.dto.InscripcionResumenOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.PresentacionInvitacionOut;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

/**
 * Contrato de servicio del módulo estudiantil para invitaciones privadas, inscripción en cursos
 * publicados, consulta del curso inscrito y descarga autorizada de materiales adjuntos.
 *
 * <p>Valida códigos de invitación por hash SHA-256 bajo control de tasa de intentos fallidos,
 * impide la autoinscripción del docente propietario y exige inscripción activa y curso publicado
 * para cualquier acceso al contenido privado.
 */
public interface InscripcionCursoService {

    /** Resultado de una operación de inscripción indicando si se creó o reactivó un registro. */
    record ResultadoInscripcion(InscripcionCursoOut inscripcion, boolean creada) {}

    /**
     * Previsualiza la información básica de un curso privado a partir de su código de invitación.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si la cuenta no está activa; 404 si el código es inválido o inexistente; 409 si la invitación está revocada/expirada o el curso no está publicado; 429 si excede el límite de intentos fallidos.
     */
    PresentacionInvitacionOut previsualizar(UUID actor, String codigo);

    /**
     * Inscribe a un estudiante activo en un curso publicado mediante un código de invitación vigente.
     *
     * <p>Si el estudiante ya tiene una inscripción activa, la operación es idempotente y devuelve
     * {@code creada = false}; si existía una inscripción previa inactiva, la reactiva.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si no posee rol {@code ESTUDIANTE} activo; 404 si el código no existe; 409 si el actor es el docente propietario, la invitación/curso no están disponibles o ocurre una inscripción concurrente.
     */
    ResultadoInscripcion inscribirse(UUID actor, String codigo);

    /**
     * Lista paginadamente los cursos publicados en los que el estudiante tiene inscripción activa,
     * enriquecidos con métricas agregadas de modelos, materiales, práctica unificada y examen.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si no es una cuenta estudiantil activa.
     */
    PageDto<InscripcionResumenOut> misInscripciones(UUID actor, String q, Pageable pagina);

    /**
     * Consulta la vista completa de un curso privado publicado para un estudiante inscrito,
     * sin exponer preguntas ni claves correctas del examen final.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si no tiene inscripción activa o el curso no está publicado; 404 si el curso no existe o está eliminado.
     */
    CursoEstudianteOut detalleCursoInscrito(UUID actor, UUID cursoId);

    /**
     * Resuelve el flujo binario y metadatos de un archivo adjunto privado perteneciente a un curso inscrito.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si no tiene acceso autorizado al curso; 404 si el recurso no existe o no corresponde a un archivo disponible.
     */
    RecursoCursoService.DescargaMaterial descargarArchivoCursoInscrito(UUID actor, UUID cursoId, UUID recursoId);
}
