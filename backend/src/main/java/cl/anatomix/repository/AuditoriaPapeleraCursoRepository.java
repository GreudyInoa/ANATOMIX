package cl.anatomix.repository;

import cl.anatomix.entity.AuditoriaPapeleraCurso;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditoriaPapeleraCursoRepository extends JpaRepository<AuditoriaPapeleraCurso, UUID> {
    List<AuditoriaPapeleraCurso> findAllByOrderByOcurridoEnDescIdAsc();
}
