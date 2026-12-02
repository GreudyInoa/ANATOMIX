package cl.anatomix.repository;

import cl.anatomix.entity.AuditoriaConsolidada;
import java.util.List;
import java.util.UUID;
import org.springframework.data.repository.Repository;

/**
 * Repositorio estrictamente de solo lectura para {@link AuditoriaConsolidada}.
 *
 * <p>Extiende la interfaz marcadora {@link Repository} (en lugar de {@code JpaRepository} o
 * {@code JpaSpecificationExecutor}) junto con {@link AuditoriaConsolidadaConsulta} para impedir en
 * tiempo de compilación cualquier operación de escritura o borrado sobre la vista SQL.
 */
public interface AuditoriaConsolidadaRepository
        extends Repository<AuditoriaConsolidada, UUID>, AuditoriaConsolidadaConsulta {

    /**
     * Obtiene los 6 registros más recientes de la vista consolidada ordenados de forma determinista.
     *
     * @return hasta 6 eventos ordenados por {@code ocurridoEn DESC, id ASC}.
     */
    List<AuditoriaConsolidada> findTop6ByOrderByOcurridoEnDescIdAsc();
}
