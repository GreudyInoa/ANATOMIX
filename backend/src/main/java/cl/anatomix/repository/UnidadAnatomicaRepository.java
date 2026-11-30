package cl.anatomix.repository;

import cl.anatomix.entity.UnidadAnatomica;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UnidadAnatomicaRepository extends JpaRepository<UnidadAnatomica, UUID> {
    List<UnidadAnatomica> findByEstadoOrderByNombreAsc(String estado);
}
