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

    List<IntentoPracticaCurso> findByUsuarioIdAndCursoIdOrderByNumeroIntentoDesc(UUID usuarioId, UUID cursoId);

    @Query("select i.usuarioId, i.cursoId, i.id, i.estado, i.puntaje, i.puntajeMaximo, "
            + "i.totalPreguntas, i.correctas, i.entregadoEn, i.iniciadoEn "
            + "from IntentoPracticaCurso i "
            + "where i.usuarioId in :usuarioIds and i.cursoId in :cursoIds "
            + "order by i.numeroIntento desc")
    List<Object[]> findResumenPorUsuariosYCursos(@Param("usuarioIds") Collection<UUID> usuarioIds,
            @Param("cursoIds") Collection<UUID> cursoIds);
}
