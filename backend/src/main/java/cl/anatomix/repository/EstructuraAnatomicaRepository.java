package cl.anatomix.repository;

import cl.anatomix.entity.EstructuraAnatomica;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Repositorio JPA de estructuras anatómicas con consulta por lotes ({@code IN}) para construir
 * catálogos jerárquicos sin incurrir en consultas N+1 por modelo.
 */
public interface EstructuraAnatomicaRepository extends JpaRepository<EstructuraAnatomica, UUID> {
    List<EstructuraAnatomica> findByModeloIdOrderByOrdenAsc(UUID modeloId);

    /**
     * Carga en una sola consulta las estructuras pertenecientes a múltiples modelos anatómicos.
     *
     * @param modeloIds identificadores de los modelos consultados.
     * @return lista de estructuras ordenadas por {@code orden ASC, id ASC}.
     */
    @Query("""
            select e from EstructuraAnatomica e
            where e.modeloId in :modeloIds
            order by e.orden asc, e.id asc
            """)
    List<EstructuraAnatomica> findByModeloIdInOrderByOrdenAscIdAsc(
            @Param("modeloIds") Collection<UUID> modeloIds);
}
