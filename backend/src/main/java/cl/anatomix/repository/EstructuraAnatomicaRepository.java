package cl.anatomix.repository;

import cl.anatomix.entity.EstructuraAnatomica;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EstructuraAnatomicaRepository extends JpaRepository<EstructuraAnatomica, UUID> {
    List<EstructuraAnatomica> findByModeloIdOrderByOrdenAsc(UUID modeloId);

    /** Carga por lotes ({@code IN}) para evitar consultas N+1 por modelo. */
    @Query("""
            select e from EstructuraAnatomica e
            where e.modeloId in :modeloIds
            order by e.orden asc, e.id asc
            """)
    List<EstructuraAnatomica> findByModeloIdInOrderByOrdenAscIdAsc(
            @Param("modeloIds") Collection<UUID> modeloIds);
}
