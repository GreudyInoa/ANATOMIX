package cl.anatomix.repository;

import cl.anatomix.entity.FichaAsignada;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FichaAsignadaRepository extends JpaRepository<FichaAsignada, UUID> {

    @Query("""
            select f from FichaAsignada f
            where f.inscripcionId = :inscripcionId
              and f.estado <> 'ELIMINADA'
              and (:estado = '' or f.estado = :estado)
              and (
                :q = ''
                or locate(lower(:q), lower(f.titulo)) > 0
                or locate(lower(:q), lower(f.descripcion)) > 0
              )
            """)
    Page<FichaAsignada> buscarActivasPorInscripcion(
            @Param("inscripcionId") UUID inscripcionId,
            @Param("estado") String estado,
            @Param("q") String q,
            Pageable pageable);

    @Query("""
            select f from FichaAsignada f
            where f.inscripcionId = :inscripcionId
              and f.estado = 'ELIMINADA'
              and (
                :q = ''
                or locate(lower(:q), lower(f.titulo)) > 0
                or locate(lower(:q), lower(f.descripcion)) > 0
              )
            """)
    Page<FichaAsignada> buscarEliminadasPorInscripcion(
            @Param("inscripcionId") UUID inscripcionId,
            @Param("q") String q,
            Pageable pageable);

    @Query("""
            select f from FichaAsignada f
            where f.cursoId = :cursoId
              and f.titularUsuarioId = :titularId
              and f.estado = 'PUBLICADA'
              and (
                :q = ''
                or locate(lower(:q), lower(f.titulo)) > 0
                or locate(lower(:q), lower(f.descripcion)) > 0
              )
            """)
    Page<FichaAsignada> buscarPublicadasParaEstudianteEnCurso(
            @Param("cursoId") UUID cursoId,
            @Param("titularId") UUID titularId,
            @Param("q") String q,
            Pageable pageable);

    @Query("select count(f) > 0 from FichaAsignada f where f.inscripcionId = :inscripcionId "
            + "and f.estado <> 'ELIMINADA' and lower(f.titulo) = lower(:titulo) "
            + "and (:excluirId is null or f.id <> :excluirId)")
    boolean existeTituloActivoEnInscripcion(
            @Param("inscripcionId") UUID inscripcionId,
            @Param("titulo") String titulo,
            @Param("excluirId") UUID excluirId);

    @Query("select f.id from FichaAsignada f where f.cursoId = :cursoId")
    List<UUID> findIdsPorCurso(@Param("cursoId") UUID cursoId);
}
