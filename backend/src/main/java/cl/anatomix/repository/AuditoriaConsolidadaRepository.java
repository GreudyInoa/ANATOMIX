package cl.anatomix.repository;

import cl.anatomix.entity.AuditoriaConsolidada;
import java.util.List;
import java.util.UUID;
import org.springframework.data.repository.Repository;

public interface AuditoriaConsolidadaRepository
        extends Repository<AuditoriaConsolidada, UUID>, AuditoriaConsolidadaConsulta {
    List<AuditoriaConsolidada> findTop6ByOrderByOcurridoEnDescIdAsc();
}
