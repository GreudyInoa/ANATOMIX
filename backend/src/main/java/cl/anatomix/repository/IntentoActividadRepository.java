package cl.anatomix.repository;

import cl.anatomix.entity.IntentoActividad;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface IntentoActividadRepository extends JpaRepository<IntentoActividad, UUID> {
    boolean existsByUsuarioIdAndActividadId(UUID usuarioId, UUID actividadId);
    boolean existsByActividadId(UUID actividadId);
    boolean existsByCursoIdAndActividadId(UUID cursoId, UUID actividadId);
    long countByUsuarioIdAndActividadId(UUID usuarioId, UUID actividadId);
    Optional<IntentoActividad> findByUsuarioIdAndActividadIdAndEstado(UUID usuarioId, UUID actividadId, String estado);
    Optional<IntentoActividad> findByIdAndActividadId(UUID id, UUID actividadId);

    @Query("select distinct i from IntentoActividad i "
            + "left join fetch i.respuestas r "
            + "left join fetch r.opcionesSeleccionadas "
            + "where i.id = :id and i.actividad.id = :actividadId")
    Optional<IntentoActividad> findDetallePorIdYActividad(@Param("id") UUID id, @Param("actividadId") UUID actividadId);

    @Query("select distinct i from IntentoActividad i "
            + "left join fetch i.respuestas r "
            + "left join fetch r.opcionesSeleccionadas "
            + "where i.usuarioId = :usuarioId and i.actividad.id = :actividadId and i.estado = 'INICIADO' "
            + "and ((:cursoId is null and i.cursoId is null) or i.cursoId = :cursoId)")
    Optional<IntentoActividad> findActivoEnContexto(
            @Param("usuarioId") UUID usuarioId,
            @Param("actividadId") UUID actividadId,
            @Param("cursoId") UUID cursoId);

    @Query("select count(i) from IntentoActividad i "
            + "where i.usuarioId = :usuarioId and i.actividad.id = :actividadId "
            + "and ((:cursoId is null and i.cursoId is null) or i.cursoId = :cursoId)")
    long contarEnContexto(
            @Param("usuarioId") UUID usuarioId,
            @Param("actividadId") UUID actividadId,
            @Param("cursoId") UUID cursoId);

    @Query("select i from IntentoActividad i "
            + "where i.usuarioId = :usuarioId and i.actividad.id = :actividadId "
            + "and ((:cursoId is null and i.cursoId is null) or i.cursoId = :cursoId) "
            + "order by i.numeroIntento desc")
    List<IntentoActividad> listarEnContexto(
            @Param("usuarioId") UUID usuarioId,
            @Param("actividadId") UUID actividadId,
            @Param("cursoId") UUID cursoId);

    @Query("select distinct i.actividad.id from IntentoActividad i where i.actividad.id in :ids")
    List<UUID> findActividadIdsConIntentos(@Param("ids") Collection<UUID> ids);

    @Query("select (count(i) > 0) from IntentoActividad i "
            + "where i.cursoId = :cursoId or i.actividad.cursoId = :cursoId")
    boolean existeHistorialEnCurso(@Param("cursoId") UUID cursoId);

    @Query("select (count(i) > 0) from IntentoActividad i "
            + "where (i.cursoId = :cursoId or i.actividad.cursoId = :cursoId) and i.estado = 'INICIADO'")
    boolean existeIntentoEnCurso(@Param("cursoId") UUID cursoId);

    @Query("select distinct coalesce(i.cursoId, i.actividad.cursoId) from IntentoActividad i "
            + "where i.cursoId in :cursoIds or i.actividad.cursoId in :cursoIds")
    List<UUID> findCursoIdsConIntentos(@Param("cursoIds") Collection<UUID> cursoIds);

    @Query("select i.usuarioId, i.actividad.id, i.estado, i.puntaje, i.puntajeMaximo, i.aprobado, "
            + "i.entregadoEn, i.iniciadoEn, i.cursoId, i.id "
            + "from IntentoActividad i "
            + "where i.usuarioId in :usuarioIds and i.actividad.id in :actividadIds "
            + "order by i.iniciadoEn desc")
    List<Object[]> findResumenPorUsuariosYActividades(@Param("usuarioIds") Collection<UUID> usuarioIds,
            @Param("actividadIds") Collection<UUID> actividadIds);
}
