package cl.anatomix.repository;

import cl.anatomix.entity.AuditoriaConsolidada;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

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
