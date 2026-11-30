package cl.anatomix.service;

import cl.anatomix.dto.InvitacionCursoOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.ParticipanteCursoOut;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

/** Gestión docente de invitaciones privadas y participantes de un curso propio. */
public interface InvitacionCursoService {

    /** Consulta la invitación vigente de un curso propio; si está publicado sin código inicial, genera uno. */
    InvitacionCursoOut obtener(UUID actor, UUID cursoId);

    /** Revoca la invitación activa y emite un nuevo código aleatorio sin expulsar estudiantes inscritos. */
    InvitacionCursoOut regenerar(UUID actor, UUID cursoId);

    /** Lista los estudiantes con inscripción activa en un curso propio. */
    PageDto<ParticipanteCursoOut> participantes(UUID actor, UUID cursoId, String q, String orden, Pageable pagina);
}
