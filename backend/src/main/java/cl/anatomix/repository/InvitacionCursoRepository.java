package cl.anatomix.repository;

import cl.anatomix.entity.InvitacionCurso;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Consultas de invitaciones privadas asociadas a cursos docentes. */
public interface InvitacionCursoRepository extends JpaRepository<InvitacionCurso, UUID> {

    Optional<InvitacionCurso> findByCursoIdAndEstado(UUID cursoId, String estado);

    List<InvitacionCurso> findAllByCursoIdAndEstado(UUID cursoId, String estado);

    Optional<InvitacionCurso> findByCodigoSha256(String codigoSha256);

    boolean existsByCodigoSha256(String codigoSha256);
}
