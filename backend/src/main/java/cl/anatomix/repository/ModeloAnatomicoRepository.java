package cl.anatomix.repository;

import cl.anatomix.entity.ModeloAnatomico;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Consultas por lotes ({@code IN}) sobre modelos anatómicos para evitar cargas N+1. */
public interface ModeloAnatomicoRepository extends JpaRepository<ModeloAnatomico, UUID> {
    List<ModeloAnatomico> findByUnidadIdOrderByVersionActivoDesc(UUID unidadId);

    @Query("""
            select m from ModeloAnatomico m
            where m.unidadId in :unidadIds
            order by m.versionActivo desc, m.id asc
            """)
    List<ModeloAnatomico> findByUnidadIdInOrderByVersionActivoDescIdAsc(
            @Param("unidadIds") Collection<UUID> unidadIds);

    @Query("""
            select m from ModeloAnatomico m
            where m.unidadId in :unidadIds and m.estado in :estados
            order by m.versionActivo desc, m.id asc
            """)
    List<ModeloAnatomico> findByUnidadIdInAndEstadoInOrderByVersionActivoDescIdAsc(
            @Param("unidadIds") Collection<UUID> unidadIds,
            @Param("estados") Collection<String> estados);
}
