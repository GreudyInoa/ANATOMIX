package cl.anatomix.repository;

import cl.anatomix.entity.AuditoriaConsolidada;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

/**
 * Fragmento de repositorio personalizado de solo lectura para consultas dinámicas paginadas sobre
 * la vista {@code v_auditoria_consolidada}.
 *
 * <p>Sustituye el uso de {@code JpaSpecificationExecutor} para evitar exponer métodos mutables
 * como {@code delete(Specification)} sobre una proyección inmutable de solo lectura.
 */
public interface AuditoriaConsolidadaConsulta {

    /**
     * Busca paginadamente registros de auditoría consolidada combinando filtros dinámicos en SQL.
     *
     * @param texto término en minúsculas buscado por subcadena en actor, acción, tipo, recurso y observación.
     * @param accion código exacto opcional de acción auditada.
     * @param recursoTipo código exacto opcional de tipo de recurso auditado.
     * @param actorId identificador opcional del actor que ejecutó la acción.
     * @param desde límite temporal inferior inclusivo sobre {@code ocurridoEn}.
     * @param hasta límite temporal superior inclusivo sobre {@code ocurridoEn}.
     * @param pageable configuración de página, tamaño y ordenamiento SQL.
     * @return página de registros de {@link AuditoriaConsolidada} y conteo total en PostgreSQL.
     */
    Page<AuditoriaConsolidada> buscar(
            String texto,
            String accion,
            String recursoTipo,
            UUID actorId,
            Instant desde,
            Instant hasta,
            Pageable pageable);
}
