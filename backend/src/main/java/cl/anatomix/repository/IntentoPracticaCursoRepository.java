package cl.anatomix.repository;

import cl.anatomix.entity.IntentoPracticaCurso;
import cl.anatomix.entity.Pregunta;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface IntentoPracticaCursoRepository extends JpaRepository<IntentoPracticaCurso, UUID> {

    @Query("select distinct r.actividadId from IntentoPracticaCurso i join i.respuestas r "
            + "where r.actividadId in :ids")
    List<UUID> findActividadIdsConRespuestas(@Param("ids") Collection<UUID> ids);

    @Query("select count(r) from IntentoPracticaCurso i join i.respuestas r where r.actividadId = :actividadId")
    long countRespuestasPorActividad(@Param("actividadId") UUID actividadId);

    @Query("select count(r) from IntentoPracticaCurso i join i.respuestas r "
            + "where i.cursoId = :cursoId and r.actividadId = :actividadId")
    long countRespuestasPorCursoYActividad(@Param("cursoId") UUID cursoId, @Param("actividadId") UUID actividadId);

    @Query("select distinct i from IntentoPracticaCurso i "
            + "left join fetch i.respuestas r "
            + "left join fetch r.pregunta p "
            + "left join fetch r.opcionesSeleccionadas "
            + "where i.id = :id and i.cursoId = :cursoId")
    Optional<IntentoPracticaCurso> findDetallePorIdYCurso(@Param("id") UUID id, @Param("cursoId") UUID cursoId);

    @Query("select distinct i from IntentoPracticaCurso i "
            + "left join fetch i.respuestas r "
            + "left join fetch r.pregunta p "
            + "left join fetch r.opcionesSeleccionadas "
            + "where i.usuarioId = :usuarioId and i.cursoId = :cursoId and i.estado = 'INICIADO'")
    Optional<IntentoPracticaCurso> findActivoConDetalle(@Param("usuarioId") UUID usuarioId,
            @Param("cursoId") UUID cursoId);

    @Query("select distinct p from Pregunta p left join fetch p.opciones where p.id in :ids")
    List<Pregunta> findPreguntasConOpciones(@Param("ids") Collection<UUID> ids);

    long countByUsuarioIdAndCursoId(UUID usuarioId, UUID cursoId);

    boolean existsByCursoId(UUID cursoId);

    boolean existsByCursoIdAndEstado(UUID cursoId, String estado);

    @Query("select distinct i.cursoId from IntentoPracticaCurso i where i.cursoId in :cursoIds")
    List<UUID> findCursoIdsConIntentos(@Param("cursoIds") Collection<UUID> cursoIds);

    List<IntentoPracticaCurso> findByUsuarioIdAndCursoIdOrderByNumeroIntentoDesc(UUID usuarioId, UUID cursoId);

    @Query("select i.usuarioId, i.cursoId, i.id, i.estado, i.puntaje, i.puntajeMaximo, "
            + "i.totalPreguntas, i.correctas, i.entregadoEn, i.iniciadoEn "
            + "from IntentoPracticaCurso i "
            + "where i.usuarioId in :usuarioIds and i.cursoId in :cursoIds "
            + "order by i.numeroIntento desc")
    List<Object[]> findResumenPorUsuariosYCursos(@Param("usuarioIds") Collection<UUID> usuarioIds,
            @Param("cursoIds") Collection<UUID> cursoIds);

    @Query("select i.usuarioId, i.cursoId, r.actividadId, i.id, i.estado, "
            + "coalesce(sum(r.puntos), 0), coalesce(sum(r.puntosMaximos), 0), i.entregadoEn, i.iniciadoEn "
            + "from IntentoPracticaCurso i join i.respuestas r "
            + "where i.usuarioId in :usuarioIds and i.cursoId in :cursoIds "
            + "group by i.usuarioId, i.cursoId, r.actividadId, i.id, i.estado, i.entregadoEn, i.iniciadoEn")
    List<Object[]> findResumenPorActividadEnPracticasUnificadas(
            @Param("usuarioIds") Collection<UUID> usuarioIds,
            @Param("cursoIds") Collection<UUID> cursoIds);
}
