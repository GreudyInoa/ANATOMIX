package cl.anatomix.repository;

import cl.anatomix.entity.Curso;
import cl.anatomix.entity.CursoActividad;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Consultas de prácticas educativas vinculadas a cursos privados. */
public interface CursoActividadRepository extends JpaRepository<CursoActividad, UUID> {

    @Query(value = "select ca from CursoActividad ca join fetch ca.actividad a "
            + "where ca.curso.id = :cursoId and a.estado <> 'ELIMINADA' "
            + "and (:tipo = '' or a.tipoPractica = :tipo) "
            + "and (lower(a.titulo) like lower(concat('%', :q, '%')) "
            + "or lower(a.descripcion) like lower(concat('%', :q, '%')))",
            countQuery = "select count(ca) from CursoActividad ca join ca.actividad a "
            + "where ca.curso.id = :cursoId and a.estado <> 'ELIMINADA' "
            + "and (:tipo = '' or a.tipoPractica = :tipo) "
            + "and (lower(a.titulo) like lower(concat('%', :q, '%')) "
            + "or lower(a.descripcion) like lower(concat('%', :q, '%')))")
    Page<CursoActividad> buscarActivasPorCurso(@Param("cursoId") UUID cursoId, @Param("q") String q,
            @Param("tipo") String tipo, Pageable pageable);

    @Query(value = "select ca from CursoActividad ca join fetch ca.actividad a "
            + "where ca.curso.id = :cursoId and a.estado <> 'ELIMINADA' "
            + "and (:tipo = '' or a.tipoPractica = :tipo) "
            + "and a.modeloId = :modeloId "
            + "and (lower(a.titulo) like lower(concat('%', :q, '%')) "
            + "or lower(a.descripcion) like lower(concat('%', :q, '%')))",
            countQuery = "select count(ca) from CursoActividad ca join ca.actividad a "
            + "where ca.curso.id = :cursoId and a.estado <> 'ELIMINADA' "
            + "and (:tipo = '' or a.tipoPractica = :tipo) "
            + "and a.modeloId = :modeloId "
            + "and (lower(a.titulo) like lower(concat('%', :q, '%')) "
            + "or lower(a.descripcion) like lower(concat('%', :q, '%')))")
    Page<CursoActividad> buscarActivasPorCursoYModelo(@Param("cursoId") UUID cursoId, @Param("q") String q,
            @Param("tipo") String tipo, @Param("modeloId") UUID modeloId, Pageable pageable);

    @Query("select ca from CursoActividad ca join fetch ca.actividad a "
            + "where ca.curso.id = :cursoId and a.estado <> 'ELIMINADA' "
            + "order by ca.orden asc, ca.agregadoEn asc")
    List<CursoActividad> findActivasPorCurso(@Param("cursoId") UUID cursoId);

    @Query("select count(ca) from CursoActividad ca join ca.actividad a "
            + "where ca.curso.id = :cursoId and a.estado <> 'ELIMINADA'")
    long countActivasPorCurso(@Param("cursoId") UUID cursoId);

    @Query("select ca from CursoActividad ca join fetch ca.actividad a "
            + "where ca.curso.id = :cursoId and a.id = :actividadId and a.estado <> 'ELIMINADA'")
    Optional<CursoActividad> findActivaPorCursoYActividad(@Param("cursoId") UUID cursoId,
            @Param("actividadId") UUID actividadId);

    boolean existsByCursoIdAndActividadId(UUID cursoId, UUID actividadId);

    @Query("select max(ca.orden) from CursoActividad ca join ca.actividad a "
            + "where ca.curso.id = :cursoId and a.estado <> 'ELIMINADA'")
    Optional<Integer> findMaxOrdenByCursoId(@Param("cursoId") UUID cursoId);

    @Query("select count(ca) from CursoActividad ca join ca.curso c "
            + "where ca.actividad.id = :actividadId and c.estado <> 'ELIMINADO'")
    long countCursosActivosPorActividad(@Param("actividadId") UUID actividadId);

    @Query("select count(ca) from CursoActividad ca join ca.curso c "
            + "where ca.actividad.id = :actividadId and c.estado = 'PUBLICADO'")
    long countCursosPublicadosPorActividad(@Param("actividadId") UUID actividadId);

    @Query("select count(ca) from CursoActividad ca where ca.actividad.id = :actividadId")
    long countTodosLosCursosPorActividad(@Param("actividadId") UUID actividadId);

    @Query("select c from CursoActividad ca join ca.curso c "
            + "where ca.actividad.id = :actividadId and c.docenteId = :actor order by c.nombre")
    List<Curso> cursosPropiosPorActividad(@Param("actividadId") UUID actividadId, @Param("actor") UUID actor);

    @Query("select ca.actividad.id, count(ca) from CursoActividad ca "
            + "where ca.actividad.id in :ids group by ca.actividad.id")
    List<Object[]> contarTodosLosCursosPorActividades(@Param("ids") Collection<UUID> ids);

    @Query("select ca.actividad.id, count(ca) from CursoActividad ca join ca.curso c "
            + "where ca.actividad.id in :ids and c.estado <> 'ELIMINADO' group by ca.actividad.id")
    List<Object[]> contarCursosActivosPorActividades(@Param("ids") Collection<UUID> ids);

    @Query("select ca.actividad.id, count(ca) from CursoActividad ca join ca.curso c "
            + "where ca.actividad.id in :ids and c.estado = 'PUBLICADO' group by ca.actividad.id")
    List<Object[]> contarCursosPublicadosPorActividades(@Param("ids") Collection<UUID> ids);

    @Query("select ca.curso.id, a.id, a.titulo, a.tipoPractica, ca.orden, a.modeloId "
            + "from CursoActividad ca join ca.actividad a "
            + "where ca.curso.id in :cursoIds and a.estado <> 'ELIMINADA' "
            + "order by ca.curso.id asc, ca.orden asc, ca.agregadoEn asc")
    List<Object[]> findResumenActivasPorCursos(@Param("cursoIds") Collection<UUID> cursoIds);
}
