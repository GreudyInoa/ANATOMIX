package cl.anatomix.repository;

import cl.anatomix.entity.FichaAsignada;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FichaAsignadaRepository extends JpaRepository<FichaAsignada, UUID> {

    @Query("select f from FichaAsignada f where f.inscripcionId = :inscripcionId and f.estado <> 'ELIMINADA' "
            + "order by f.actualizadoEn desc, f.id asc")
    List<FichaAsignada> buscarActivasPorInscripcion(@Param("inscripcionId") UUID inscripcionId);

    @Query("select f from FichaAsignada f where f.inscripcionId = :inscripcionId and f.estado = 'ELIMINADA' "
            + "order by f.eliminadoEn desc, f.actualizadoEn desc, f.id asc")
    List<FichaAsignada> buscarEliminadasPorInscripcion(@Param("inscripcionId") UUID inscripcionId);

    @Query("select f from FichaAsignada f where f.cursoId = :cursoId and f.titularUsuarioId = :titularId "
            + "and f.estado = 'PUBLICADA' order by f.actualizadoEn desc, f.id asc")
    List<FichaAsignada> buscarPublicadasParaEstudianteEnCurso(
            @Param("cursoId") UUID cursoId,
            @Param("titularId") UUID titularId);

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
