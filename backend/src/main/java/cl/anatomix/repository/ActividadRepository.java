package cl.anatomix.repository;

import cl.anatomix.entity.Actividad;
import java.util.Collection;
import java.util.List;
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
            + "and a.modo <> 'EXAMEN_CURSO' "
            + "and a.disponibleBiblioteca = true "
            + "and (:estado = '' or a.estado = :estado) "
            + "and (:tipo = '' or a.tipoPractica = :tipo) "
            + "and lower(a.titulo) like lower(concat('%', :q, '%'))")
    Page<Actividad> buscarPropias(@Param("actor") UUID actor, @Param("q") String q,
            @Param("estado") String estado, @Param("tipo") String tipo, Pageable pageable);

    @Query("select a from Actividad a where a.docenteId = :actor and a.estado <> 'ELIMINADA' "
            + "and a.modo <> 'EXAMEN_CURSO' "
            + "and a.disponibleBiblioteca = true "
            + "and (:estado = '' or a.estado = :estado) "
            + "and (:tipo = '' or a.tipoPractica = :tipo) "
            + "and a.modeloId = :modeloId "
            + "and lower(a.titulo) like lower(concat('%', :q, '%'))")
    Page<Actividad> buscarPropiasPorModelo(@Param("actor") UUID actor, @Param("q") String q,
            @Param("estado") String estado, @Param("tipo") String tipo,
            @Param("modeloId") UUID modeloId, Pageable pageable);

    @Query("select a from Actividad a where a.estado = 'PUBLICADA' and a.modo = 'PUBLICA' and a.unidadId = :unidad "
            + "and lower(a.titulo) like lower(concat('%', :q, '%'))")
    Page<Actividad> buscarPublicadas(@Param("unidad") UUID unidad, @Param("q") String q, Pageable pageable);

    @EntityGraph(attributePaths = {"preguntas"})
    @Query("select distinct a from Actividad a where a.id = :id")
    Optional<Actividad> detalle(@Param("id") UUID id);

    @EntityGraph(attributePaths = {"preguntas"})
    @Query("select distinct a from Actividad a where a.cursoId = :cursoId "
            + "and a.modo = 'EXAMEN_CURSO' and a.estado <> 'ELIMINADA'")
    Optional<Actividad> findExamenActivoPorCurso(@Param("cursoId") UUID cursoId);

    boolean existsByDocenteIdAndTituloIgnoreCaseAndEstadoNotAndIdNot(UUID docenteId, String titulo,
            String estado, UUID id);

    @Query("""
            select count(a) > 0 from Actividad a
            where a.docenteId = :docenteId
              and a.disponibleBiblioteca = true
              and a.modo <> 'EXAMEN_CURSO'
              and a.estado <> 'ELIMINADA'
              and lower(trim(a.titulo)) = lower(trim(:titulo))
              and a.id <> :idExcluido
            """)
    boolean existeEnBibliotecaConTitulo(@Param("docenteId") UUID docenteId,
            @Param("titulo") String titulo, @Param("idExcluido") UUID idExcluido);

    @Query("""
            select count(a) > 0 from Actividad a
            where a.cursoId = :cursoId
              and a.modo <> 'EXAMEN_CURSO'
              and a.estado <> 'ELIMINADA'
              and lower(trim(a.titulo)) = lower(trim(:titulo))
              and a.id <> :idExcluido
            """)
    boolean existeEnCursoConTitulo(@Param("cursoId") UUID cursoId,
            @Param("titulo") String titulo, @Param("idExcluido") UUID idExcluido);

    @Query("select a from Actividad a where a.docenteId = :actor and a.estado <> 'ELIMINADA' "
            + "and a.modo <> 'EXAMEN_CURSO' "
            + "and a.disponibleBiblioteca = true "
            + "and not exists (select 1 from CursoActividad ca where ca.curso.id = :cursoId and ca.actividad.id = a.id) "
            + "and (:tipo = '' or a.tipoPractica = :tipo) "
            + "and (lower(a.titulo) like lower(concat('%', :q, '%')) "
            + "or lower(a.descripcion) like lower(concat('%', :q, '%')))")
    Page<Actividad> buscarDisponiblesParaCurso(@Param("actor") UUID actor, @Param("cursoId") UUID cursoId,
            @Param("q") String q, @Param("tipo") String tipo, Pageable pageable);

    @Query("select a from Actividad a where a.docenteId = :actor and a.estado <> 'ELIMINADA' "
            + "and a.modo <> 'EXAMEN_CURSO' "
            + "and a.disponibleBiblioteca = true "
            + "and not exists (select 1 from CursoActividad ca where ca.curso.id = :cursoId and ca.actividad.id = a.id) "
            + "and (:tipo = '' or a.tipoPractica = :tipo) "
            + "and a.modeloId = :modeloId "
            + "and (lower(a.titulo) like lower(concat('%', :q, '%')) "
            + "or lower(a.descripcion) like lower(concat('%', :q, '%')))")
    Page<Actividad> buscarDisponiblesParaCursoPorModelo(@Param("actor") UUID actor, @Param("cursoId") UUID cursoId,
            @Param("q") String q, @Param("tipo") String tipo, @Param("modeloId") UUID modeloId, Pageable pageable);

    @Query("select p.actividad.id, count(p) from Pregunta p where p.actividad.id in :ids group by p.actividad.id")
    List<Object[]> contarPreguntasPorActividades(@Param("ids") Collection<UUID> ids);

    @Query("select a from Actividad a where a.cursoId in :cursoIds "
            + "and a.modo = 'EXAMEN_CURSO' and a.estado <> 'ELIMINADA'")
    List<Actividad> findExamenesActivosPorCursos(@Param("cursoIds") Collection<UUID> cursoIds);

    @Query("select p.actividad.id, sum(p.puntos) from Pregunta p where p.actividad.id in :ids group by p.actividad.id")
    List<Object[]> sumarPuntosPorActividades(@Param("ids") Collection<UUID> ids);

    @Query("select a.id from Actividad a where a.cursoId = :cursoId and a.modo = 'EXAMEN_CURSO'")
    List<UUID> findTodosExamenIdsPorCurso(@Param("cursoId") UUID cursoId);

    @Query("select count(a) from Actividad a where a.cursoId = :cursoId and a.modo <> 'EXAMEN_CURSO'")
    long countActividadesNoExamenPorCurso(@Param("cursoId") UUID cursoId);

    @Query("""
            select a from Actividad a
            where a.origen = 'ADMIN'
              and a.modo = 'PUBLICA'
              and a.cursoId is null
              and a.estado <> 'ELIMINADA'
              and (:estado = '' or a.estado = :estado)
              and (:unidadId is null or a.unidadId = :unidadId)
              and (
                :q = ''
                or lower(a.titulo) like lower(concat('%', :q, '%'))
                or lower(a.descripcion) like lower(concat('%', :q, '%'))
              )
            """)
    Page<Actividad> buscarAdminGenerales(
            @Param("q") String q,
            @Param("estado") String estado,
            @Param("unidadId") UUID unidadId,
            Pageable pageable);

    @Query("""
            select a from Actividad a
            where a.origen = 'ADMIN' and a.modo = 'PUBLICA' and a.cursoId is null
              and a.estado <> 'ELIMINADA' and (:estado = '' or a.estado = :estado) and a.modeloId = :modeloId
              and lower(a.titulo) like lower(concat('%', :q, '%'))
            """)
    Page<Actividad> buscarAdminPorModelo(@Param("q") String q, @Param("estado") String estado, @Param("modeloId") UUID modeloId, Pageable pageable);

    long countByOrigenAndModoAndEstado(String origen, String modo, String estado);

    long countByOrigenAndModoAndEstadoNot(String origen, String modo, String estado);

    @Query("""
            select count(a) > 0 from Actividad a
            where a.origen = 'ADMIN'
              and a.modo = 'PUBLICA'
              and lower(trim(a.titulo)) = lower(trim(:titulo))
              and a.estado <> 'ELIMINADA'
              and a.id <> :excluirId
            """)
    boolean existeTituloGeneralActivo(@Param("titulo") String titulo, @Param("excluirId") UUID excluirId);

    @Query("""
            select a.unidadId, count(a) from Actividad a
            where a.origen = 'ADMIN' and a.modo = 'PUBLICA' and a.estado = 'PUBLICADA'
            group by a.unidadId
            """)
    List<Object[]> contarGeneralesPublicadasPorUnidad();
}
