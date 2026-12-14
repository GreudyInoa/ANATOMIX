package cl.anatomix.service;

import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaCrearIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaEditarIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaPublicarIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaDocenteDetalleOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaDocenteResumenOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaEstudianteDetalleOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaEstudianteResumenOut;
import cl.anatomix.dto.PageDto;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

/**
 * Contrato de servicio del módulo de fichas educativas asignadas (herencia {@code JOINED} sobre
 * {@code RecursoEducativo}).
 *
 * <p>Separa explícitamente al docente actor (propietario del curso) del estudiante titular de la
 * ficha, sin abrir nunca apuntes personales privados. Cubre ciclo de vida completo con sanitización
 * HTML, unicidad de título activo por inscripción, control optimista de versión, baja lógica,
 * restauración a borrador, historial de auditoría y consulta estudiantil de solo lectura.
 */
public interface FichaAsignadaService {

    /**
     * Lista paginadamente las fichas activas ({@code BORRADOR} o {@code PUBLICADA}) asignadas a una inscripción.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si el filtro es inválido; 403 si el curso pertenece a otro docente o está eliminado; 404 si la inscripción no existe.
     */
    PageDto<FichaDocenteResumenOut> listarActivasPorInscripcion(
            UUID docenteActorId, UUID inscripcionId, String q, String estado, Pageable pageable);

    /** Lista paginadamente las fichas eliminadas lógicamente asociadas a una inscripción. */
    PageDto<FichaDocenteResumenOut> listarEliminadasPorInscripcion(
            UUID docenteActorId, UUID inscripcionId, String q, Pageable pageable);

    /**
     * Crea una ficha educativa asignada para un estudiante con inscripción activa y registra su auditoría inicial.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si el contenido visible tiene menos de 5 caracteres o la anatomía es incoherente; 403 si el curso no pertenece al docente; 409 si la inscripción no está activa o el título ya existe.
     */
    FichaDocenteDetalleOut crear(UUID docenteActorId, UUID inscripcionId, FichaAsignadaCrearIn entrada);

    /**
     * Consulta el detalle docente e historial completo de cambios de una ficha asignada.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si pertenece a otro docente; 404 si no existe.
     */
    FichaDocenteDetalleOut detalleDocente(UUID docenteActorId, UUID fichaId);

    /**
     * Edita una ficha asignada no eliminada validando versión optimista y unicidad de título, y registra auditoría.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 por contenido o anatomía inválidos; 403 si no es propietario; 404 si no existe; 409 si está eliminada, hay conflicto de versión o título duplicado.
     */
    FichaDocenteDetalleOut editar(UUID docenteActorId, UUID fichaId, FichaAsignadaEditarIn entrada);

    /**
     * Publica una ficha asignada para el estudiante titular o la devuelve a estado borrador, auditando la transición.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si no es propietario; 404 si no existe; 409 si está eliminada, hay conflicto de versión o se intenta publicar sobre una inscripción inactiva.
     */
    FichaDocenteDetalleOut cambiarPublicacion(UUID docenteActorId, UUID fichaId, FichaAsignadaPublicarIn entrada);

    /**
     * Elimina lógicamente una ficha asignada y registra el evento de auditoría (operación idempotente si ya estaba eliminada).
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si no es propietario; 404 si no existe; 409 si la versión no coincide.
     */
    void eliminarLogicamente(UUID docenteActorId, UUID fichaId, Long versionEsperada);

    /**
     * Restaura una ficha eliminada lógicamente devolviéndola siempre a estado {@code BORRADOR} y auditando la acción.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si no es propietario; 404 si no existe; 409 si no estaba eliminada, la versión difiere o existe colisión de título activo.
     */
    FichaDocenteDetalleOut restaurarABorrador(UUID docenteActorId, UUID fichaId, Long versionEsperada);

    /**
     * Lista paginadamente las fichas publicadas dirigidas al estudiante autenticado dentro de un curso publicado.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si el curso no está publicado o no existe inscripción activa; 404 si el curso no existe.
     */
    PageDto<FichaEstudianteResumenOut> listarPublicadasEstudiante(
            UUID estudianteId, UUID cursoId, String q, Pageable pageable);

    /**
     * Consulta el detalle completo de una ficha publicada asignada exclusivamente al estudiante autenticado.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si no está inscrito o la ficha pertenece a otro estudiante; 404 si el curso o ficha no existen, no corresponden o la ficha no está publicada.
     */
    FichaEstudianteDetalleOut detallePublicadaEstudiante(UUID estudianteId, UUID cursoId, UUID fichaId);
}
