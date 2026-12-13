package cl.anatomix.repository;

import cl.anatomix.entity.ContenidoEstructura;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContenidoEstructuraRepository extends JpaRepository<ContenidoEstructura, UUID> {
    List<ContenidoEstructura> findByEstructuraIdIn(Collection<UUID> ids);
}
