package cl.anatomix.repository;

import cl.anatomix.entity.AuditoriaAdmin;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditoriaAdminRepository extends JpaRepository<AuditoriaAdmin, UUID> {
    List<AuditoriaAdmin> findAllByOrderByOcurridoEnDescIdAsc();
}
