package cl.anatomix.repository;

import cl.anatomix.entity.RecursoCurso;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Consultas de materiales y videos exclusivos de cursos docentes. */
public interface RecursoCursoRepository extends JpaRepository<RecursoCurso, UUID> {

    @Query("select r from RecursoCurso r where r.cursoId = :cursoId and r.estado <> 'ELIMINADA' "
            + "and (:subtipo = '' or r.subtipo = :subtipo) "
            + "and (lower(r.titulo) like lower(concat('%', :q, '%')) "
            + "or lower(r.descripcion) like lower(concat('%', :q, '%')) "
            + "or (r.nombreOriginal is not null and lower(r.nombreOriginal) like lower(concat('%', :q, '%'))))")
    Page<RecursoCurso> buscarActivosPorCurso(@Param("cursoId") UUID cursoId, @Param("q") String q,
            @Param("subtipo") String subtipo, Pageable pageable);

    Optional<RecursoCurso> findByIdAndCursoIdAndEstadoNot(UUID id, UUID cursoId, String estadoExcluido);

    boolean existsByCursoIdAndTituloIgnoreCaseAndEstadoNotAndIdNot(UUID cursoId, String titulo,
            String estadoExcluido, UUID idExcluido);

    boolean existsByCursoIdAndYoutubeVideoIdAndEstadoNotAndIdNot(UUID cursoId, String youtubeVideoId,
            String estadoExcluido, UUID idExcluido);

    @Query("select r from RecursoCurso r where r.cursoId = :cursoId and r.estado <> 'ELIMINADA' and r.modeloId is not null")
    List<RecursoCurso> findActivosConAnatomiaPorCurso(@Param("cursoId") UUID cursoId);

    long countByCursoIdAndEstadoNot(UUID cursoId, String estadoExcluido);

    @Query("select r.cursoId, count(r) from RecursoCurso r where r.cursoId in :cursoIds and r.estado <> 'ELIMINADA' group by r.cursoId")
    List<Object[]> contarActivosPorCursos(@Param("cursoIds") Collection<UUID> cursoIds);

    List<RecursoCurso> findAllByCursoId(UUID cursoId);

    long countByRutaPrivadaAndCursoIdNot(String rutaPrivada, UUID cursoId);

    long countByRutaPrivada(String rutaPrivada);
}
