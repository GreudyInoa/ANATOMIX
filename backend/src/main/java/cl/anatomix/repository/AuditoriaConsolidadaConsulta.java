package cl.anatomix.repository;

import cl.anatomix.entity.AuditoriaConsolidada;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

/** Consultas dinámicas paginadas de solo lectura sobre {@code v_auditoria_consolidada}; evita exponer operaciones mutables de {@code JpaSpecificationExecutor}. */
public interface AuditoriaConsolidadaConsulta {

    Page<AuditoriaConsolidada> buscar(
            String texto,
            String accion,
            String recursoTipo,
            UUID actorId,
            Instant desde,
            Instant hasta,
            Pageable pageable);
}
