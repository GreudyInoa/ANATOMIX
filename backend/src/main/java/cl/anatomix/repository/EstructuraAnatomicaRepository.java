package cl.anatomix.repository;

import cl.anatomix.entity.EstructuraAnatomica;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EstructuraAnatomicaRepository extends JpaRepository<EstructuraAnatomica, UUID> {
    List<EstructuraAnatomica> findByModeloIdOrderByOrdenAsc(UUID modeloId);
}
