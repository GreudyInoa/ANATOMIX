package cl.anatomix.repository;

import cl.anatomix.entity.AuditoriaConsolidada;
import java.util.List;
import java.util.UUID;
import org.springframework.data.repository.Repository;

/** Repositorio de solo lectura sobre {@link AuditoriaConsolidada}; extiende {@link Repository} en lugar de {@code JpaRepository} para impedir escrituras en tiempo de compilación. */
public interface AuditoriaConsolidadaRepository
        extends Repository<AuditoriaConsolidada, UUID>, AuditoriaConsolidadaConsulta {

    List<AuditoriaConsolidada> findTop6ByOrderByOcurridoEnDescIdAsc();
}
