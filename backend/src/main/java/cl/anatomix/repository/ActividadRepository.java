package cl.anatomix.repository;

import cl.anatomix.entity.Actividad;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ActividadRepository extends JpaRepository<Actividad, UUID> {
    @Query("select a from Actividad a where a.docenteId = :actor and a.estado <> 'ELIMINADA' "
            + "and (:estado = '' or a.estado = :estado) "
            + "and lower(a.titulo) like lower(concat('%', :q, '%'))")
    Page<Actividad> buscarPropias(@Param("actor") UUID actor, @Param("q") String q,
            @Param("estado") String estado, Pageable pageable);

    @Query("select a from Actividad a where a.estado = 'PUBLICADA' and a.unidadId = :unidad "
            + "and lower(a.titulo) like lower(concat('%', :q, '%'))")
    Page<Actividad> buscarPublicadas(@Param("unidad") UUID unidad, @Param("q") String q, Pageable pageable);

    @EntityGraph(attributePaths = {"preguntas"})
    @Query("select distinct a from Actividad a where a.id = :id")
    Optional<Actividad> detalle(@Param("id") UUID id);

    boolean existsByDocenteIdAndTituloIgnoreCaseAndEstadoNotAndIdNot(UUID docenteId, String titulo,
            String estado, UUID id);
}
