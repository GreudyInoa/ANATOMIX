package cl.anatomix.repository;

import cl.anatomix.entity.AuditoriaFichaAsignada;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditoriaFichaAsignadaRepository extends JpaRepository<AuditoriaFichaAsignada, UUID> {
    List<AuditoriaFichaAsignada> findByFichaIdOrderByOcurridoEnDesc(UUID fichaId);
}
