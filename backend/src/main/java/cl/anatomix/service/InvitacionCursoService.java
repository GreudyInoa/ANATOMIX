package cl.anatomix.service;

import cl.anatomix.dto.InvitacionCursoOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.ParticipanteCursoOut;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

/**
 * Contrato de servicio del módulo docente para consultar o regenerar invitaciones privadas y
 * listar los estudiantes inscritos en un curso propio.
 */
public interface InvitacionCursoService {

    /**
     * Consulta la invitación vigente de un curso propio; si el curso está publicado y aún no tiene
     * código activo, genera uno automáticamente.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @return invitación vigente (o estado {@code INACTIVA} si el curso sigue en borrador) junto con el total de inscritos.
     * @throws org.springframework.web.server.ResponseStatusException 403 si no es docente propietario; 404 si el curso no existe o está eliminado.
     */
    InvitacionCursoOut obtener(UUID actor, UUID cursoId);

    /**
     * Revoca todas las invitaciones activas del curso y genera un nuevo código aleatorio sin
     * expulsar a los estudiantes ya inscritos.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso publicado.
     * @return nueva invitación activa con su enlace completo.
     * @throws org.springframework.web.server.ResponseStatusException 403 si no es docente propietario; 404 si el curso no existe; 409 si el curso no está publicado.
     */
    InvitacionCursoOut regenerar(UUID actor, UUID cursoId);

    /**
     * Lista paginadamente los participantes con inscripción activa en un curso propio.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param q término opcional de búsqueda por nombre o correo.
     * @param orden criterio de ordenamiento ({@code nombre} o fecha de inscripción reciente por defecto).
     * @param pagina configuración de página y tamaño.
     * @return página de participantes activos del curso.
     * @throws org.springframework.web.server.ResponseStatusException 403 si no es docente propietario; 404 si el curso no existe o está eliminado.
     */
    PageDto<ParticipanteCursoOut> participantes(UUID actor, UUID cursoId, String q, String orden, Pageable pagina);
}
