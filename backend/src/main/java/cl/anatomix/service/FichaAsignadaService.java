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
     * @param docenteActorId identificador del docente propietario del curso.
     * @param inscripcionId identificador de la inscripción del estudiante.
     * @param q término opcional de búsqueda textual.
     * @param estado filtro opcional ({@code BORRADOR} o {@code PUBLICADA}).
     * @param pageable configuración de paginación y ordenamiento.
     * @return página de resúmenes de fichas activas.
     * @throws org.springframework.web.server.ResponseStatusException 400 si el filtro es inválido; 403 si el curso pertenece a otro docente o está eliminado; 404 si la inscripción no existe.
     */
    PageDto<FichaDocenteResumenOut> listarActivasPorInscripcion(
            UUID docenteActorId, UUID inscripcionId, String q, String estado, Pageable pageable);

    /**
     * Lista paginadamente las fichas eliminadas lógicamente asociadas a una inscripción.
     *
     * @param docenteActorId identificador del docente propietario del curso.
     * @param inscripcionId identificador de la inscripción del estudiante.
     * @param q término opcional de búsqueda textual.
     * @param pageable configuración de paginación y ordenamiento.
     * @return página de resúmenes de fichas en papelera.
     */
    PageDto<FichaDocenteResumenOut> listarEliminadasPorInscripcion(
            UUID docenteActorId, UUID inscripcionId, String q, Pageable pageable);

    /**
     * Crea una ficha educativa asignada para un estudiante con inscripción activa y registra su auditoría inicial.
     *
     * @param docenteActorId identificador del docente actor.
     * @param inscripcionId identificador de la inscripción activa del estudiante destinatario.
     * @param entrada título, contenido educativo, vinculación anatómica opcional y bandera de publicación inmediata.
     * @return detalle de la ficha creada junto con su historial de auditoría.
     * @throws org.springframework.web.server.ResponseStatusException 400 si el contenido visible tiene menos de 5 caracteres o la anatomía es incoherente; 403 si el curso no pertenece al docente; 409 si la inscripción no está activa o el título ya existe.
     */
    FichaDocenteDetalleOut crear(UUID docenteActorId, UUID inscripcionId, FichaAsignadaCrearIn entrada);

    /**
     * Consulta el detalle docente e historial completo de cambios de una ficha asignada.
     *
     * @param docenteActorId identificador del docente propietario.
     * @param fichaId identificador de la ficha asignada.
     * @return detalle de la ficha y lista cronológica descendente de eventos de auditoría.
     * @throws org.springframework.web.server.ResponseStatusException 403 si pertenece a otro docente; 404 si no existe.
     */
    FichaDocenteDetalleOut detalleDocente(UUID docenteActorId, UUID fichaId);

    /**
     * Edita una ficha asignada no eliminada validando versión optimista y unicidad de título, y registra auditoría.
     *
     * @param docenteActorId identificador del docente propietario.
     * @param fichaId identificador de la ficha a editar.
     * @param entrada datos actualizados y versión esperada.
     * @return detalle actualizado de la ficha con su historial de auditoría.
     * @throws org.springframework.web.server.ResponseStatusException 400 por contenido o anatomía inválidos; 403 si no es propietario; 404 si no existe; 409 si está eliminada, hay conflicto de versión o título duplicado.
     */
    FichaDocenteDetalleOut editar(UUID docenteActorId, UUID fichaId, FichaAsignadaEditarIn entrada);

    /**
     * Publica una ficha asignada para el estudiante titular o la devuelve a estado borrador, auditando la transición.
     *
     * @param docenteActorId identificador del docente propietario.
     * @param fichaId identificador de la ficha asignada.
     * @param entrada versión esperada y estado de publicación deseado.
     * @return detalle actualizado de la ficha.
     * @throws org.springframework.web.server.ResponseStatusException 403 si no es propietario; 404 si no existe; 409 si está eliminada, hay conflicto de versión o se intenta publicar sobre una inscripción inactiva.
     */
    FichaDocenteDetalleOut cambiarPublicacion(UUID docenteActorId, UUID fichaId, FichaAsignadaPublicarIn entrada);

    /**
     * Elimina lógicamente una ficha asignada y registra el evento de auditoría (operación idempotente si ya estaba eliminada).
     *
     * @param docenteActorId identificador del docente propietario.
     * @param fichaId identificador de la ficha asignada.
     * @param versionEsperada versión esperada opcional para control optimista.
     * @throws org.springframework.web.server.ResponseStatusException 403 si no es propietario; 404 si no existe; 409 si la versión no coincide.
     */
    void eliminarLogicamente(UUID docenteActorId, UUID fichaId, Long versionEsperada);

    /**
     * Restaura una ficha eliminada lógicamente devolviéndola siempre a estado {@code BORRADOR} y auditando la acción.
     *
     * @param docenteActorId identificador del docente propietario.
     * @param fichaId identificador de la ficha en papelera.
     * @param versionEsperada versión esperada opcional para control optimista.
     * @return detalle de la ficha restaurada en borrador.
     * @throws org.springframework.web.server.ResponseStatusException 403 si no es propietario; 404 si no existe; 409 si no estaba eliminada, la versión difiere o existe colisión de título activo.
     */
    FichaDocenteDetalleOut restaurarABorrador(UUID docenteActorId, UUID fichaId, Long versionEsperada);

    /**
     * Lista paginadamente las fichas publicadas dirigidas al estudiante autenticado dentro de un curso publicado.
     *
     * @param estudianteId identificador del estudiante titular.
     * @param cursoId identificador del curso inscrito.
     * @param q término opcional de búsqueda textual.
     * @param pageable configuración de paginación y ordenamiento.
     * @return página de resúmenes visibles para el estudiante.
     * @throws org.springframework.web.server.ResponseStatusException 403 si el curso no está publicado o no existe inscripción activa; 404 si el curso no existe.
     */
    PageDto<FichaEstudianteResumenOut> listarPublicadasEstudiante(
            UUID estudianteId, UUID cursoId, String q, Pageable pageable);

    /**
     * Consulta el detalle completo de una ficha publicada asignada exclusivamente al estudiante autenticado.
     *
     * @param estudianteId identificador del estudiante titular.
     * @param cursoId identificador del curso inscrito.
     * @param fichaId identificador de la ficha publicada.
     * @return contenido educativo y metadatos visibles para el estudiante.
     * @throws org.springframework.web.server.ResponseStatusException 403 si no está inscrito o la ficha pertenece a otro estudiante; 404 si el curso o ficha no existen, no corresponden o la ficha no está publicada.
     */
    FichaEstudianteDetalleOut detallePublicadaEstudiante(UUID estudianteId, UUID cursoId, UUID fichaId);
}
