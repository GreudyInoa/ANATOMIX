package cl.anatomix.repository;

import cl.anatomix.entity.ModeloAnatomico;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Repositorio JPA de modelos anatómicos 3D con consultas optimizadas por lotes ({@code IN}) para
 * evitar cargas N+1 en los catálogos docente y administrativo.
 */
public interface ModeloAnatomicoRepository extends JpaRepository<ModeloAnatomico, UUID> {
    List<ModeloAnatomico> findByUnidadIdOrderByVersionActivoDesc(UUID unidadId);

    /**
     * Carga en una sola consulta los modelos de un conjunto de unidades ordenados de forma determinista.
     *
     * @param unidadIds identificadores de las unidades anatómicas consultadas.
     * @return lista de modelos ordenados por {@code versionActivo DESC, id ASC}.
     */
    @Query("""
            select m from ModeloAnatomico m
            where m.unidadId in :unidadIds
            order by m.versionActivo desc, m.id asc
            """)
    List<ModeloAnatomico> findByUnidadIdInOrderByVersionActivoDescIdAsc(
            @Param("unidadIds") Collection<UUID> unidadIds);

    /**
     * Carga en una sola consulta los modelos de un conjunto de unidades filtrados por estados utilizables.
     *
     * @param unidadIds identificadores de las unidades anatómicas consultadas.
     * @param estados estados permitidos (por ejemplo {@code DISPONIBLE} y {@code EN_REVISION}).
     * @return lista de modelos filtrados y ordenados por {@code versionActivo DESC, id ASC}.
     */
    @Query("""
            select m from ModeloAnatomico m
            where m.unidadId in :unidadIds and m.estado in :estados
            order by m.versionActivo desc, m.id asc
            """)
    List<ModeloAnatomico> findByUnidadIdInAndEstadoInOrderByVersionActivoDescIdAsc(
            @Param("unidadIds") Collection<UUID> unidadIds,
            @Param("estados") Collection<String> estados);
}
