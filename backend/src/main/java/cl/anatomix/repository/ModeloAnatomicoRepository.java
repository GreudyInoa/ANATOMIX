package cl.anatomix.repository;

import cl.anatomix.entity.ModeloAnatomico;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ModeloAnatomicoRepository extends JpaRepository<ModeloAnatomico, UUID> {
    List<ModeloAnatomico> findByUnidadIdOrderByVersionActivoDesc(UUID unidadId);
}
