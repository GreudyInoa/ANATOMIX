package cl.anatomix.repository;

import cl.anatomix.dto.InscripcionDocenteFila;
import cl.anatomix.dto.InscripcionEstudianteFila;
import cl.anatomix.dto.ParticipanteCursoOut;
import cl.anatomix.entity.InscripcionCurso;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Consultas de inscripciones privadas de estudiantes a cursos. */
public interface InscripcionCursoRepository extends JpaRepository<InscripcionCurso, UUID> {

    Optional<InscripcionCurso> findByCursoIdAndEstudianteId(UUID cursoId, UUID estudianteId);

    Optional<InscripcionCurso> findByCursoIdAndEstudianteIdAndEstado(UUID cursoId, UUID estudianteId, String estado);

    boolean existsByCursoIdAndEstudianteIdAndEstado(UUID cursoId, UUID estudianteId, String estado);

    long countByCursoIdAndEstado(UUID cursoId, String estado);

    boolean existsByCursoId(UUID cursoId);

    @Query("select i.cursoId, count(i) from InscripcionCurso i "
            + "where i.cursoId in :cursoIds and i.estado = 'ACTIVA' group by i.cursoId")
    List<Object[]> contarActivasPorCursos(@Param("cursoIds") Collection<UUID> cursoIds);

    @Query(value = "select new cl.anatomix.dto.ParticipanteCursoOut("
            + "i.id, u.id, u.nombre, u.emailNormalizado, i.estado, i.inscritoEn) "
            + "from InscripcionCurso i join Usuario u on u.id = i.estudianteId "
            + "where i.cursoId = :cursoId and i.estado = 'ACTIVA' "
            + "and (:q = '' or lower(u.nombre) like lower(concat('%', :q, '%')) "
            + "or lower(u.emailNormalizado) like lower(concat('%', :q, '%'))) "
            + "order by i.inscritoEn desc, i.id asc",
            countQuery = "select count(i) from InscripcionCurso i join Usuario u on u.id = i.estudianteId "
            + "where i.cursoId = :cursoId and i.estado = 'ACTIVA' "
            + "and (:q = '' or lower(u.nombre) like lower(concat('%', :q, '%')) "
            + "or lower(u.emailNormalizado) like lower(concat('%', :q, '%')))")
    Page<ParticipanteCursoOut> buscarParticipantesRecientes(@Param("cursoId") UUID cursoId,
            @Param("q") String q, Pageable pageable);

    @Query(value = "select new cl.anatomix.dto.ParticipanteCursoOut("
            + "i.id, u.id, u.nombre, u.emailNormalizado, i.estado, i.inscritoEn) "
            + "from InscripcionCurso i join Usuario u on u.id = i.estudianteId "
            + "where i.cursoId = :cursoId and i.estado = 'ACTIVA' "
            + "and (:q = '' or lower(u.nombre) like lower(concat('%', :q, '%')) "
            + "or lower(u.emailNormalizado) like lower(concat('%', :q, '%'))) "
            + "order by lower(u.nombre) asc, i.inscritoEn desc",
            countQuery = "select count(i) from InscripcionCurso i join Usuario u on u.id = i.estudianteId "
            + "where i.cursoId = :cursoId and i.estado = 'ACTIVA' "
            + "and (:q = '' or lower(u.nombre) like lower(concat('%', :q, '%')) "
            + "or lower(u.emailNormalizado) like lower(concat('%', :q, '%')))")
    Page<ParticipanteCursoOut> buscarParticipantesPorNombre(@Param("cursoId") UUID cursoId,
            @Param("q") String q, Pageable pageable);

    @Query(value = "select new cl.anatomix.dto.InscripcionEstudianteFila("
            + "i.id, c.id, c.nombre, c.descripcion, d.nombre, c.duracionSemanas, i.estado, i.inscritoEn, "
            + "c.fechaFinGeneral, i.fechaLimiteIndividual) "
            + "from InscripcionCurso i "
            + "join Curso c on c.id = i.cursoId "
            + "join Usuario d on d.id = c.docenteId "
            + "where i.estudianteId = :estudianteId and i.estado = 'ACTIVA' and c.estado = 'PUBLICADO' "
            + "and (:q = '' or lower(c.nombre) like lower(concat('%', :q, '%')) "
            + "or lower(c.descripcion) like lower(concat('%', :q, '%')) "
            + "or lower(d.nombre) like lower(concat('%', :q, '%'))) "
            + "order by i.inscritoEn desc, i.id asc",
            countQuery = "select count(i) from InscripcionCurso i join Curso c on c.id = i.cursoId "
            + "join Usuario d on d.id = c.docenteId "
            + "where i.estudianteId = :estudianteId and i.estado = 'ACTIVA' and c.estado = 'PUBLICADO' "
            + "and (:q = '' or lower(c.nombre) like lower(concat('%', :q, '%')) "
            + "or lower(c.descripcion) like lower(concat('%', :q, '%')) "
            + "or lower(d.nombre) like lower(concat('%', :q, '%')))")
    Page<InscripcionEstudianteFila> buscarCursosInscritos(@Param("estudianteId") UUID estudianteId,
            @Param("q") String q, Pageable pageable);

    @Query("select count(distinct i.estudianteId) from InscripcionCurso i "
            + "join Curso c on c.id = i.cursoId "
            + "where c.docenteId = :docenteId and c.estado <> 'ELIMINADO' and i.estado = 'ACTIVA'")
    long countDistinctEstudiantesActivosPorDocente(@Param("docenteId") UUID docenteId);

    @Query("select count(i) from InscripcionCurso i "
            + "join Curso c on c.id = i.cursoId "
            + "where c.docenteId = :docenteId and c.estado <> 'ELIMINADO' and i.estado = 'ACTIVA'")
    long countInscripcionesActivasPorDocente(@Param("docenteId") UUID docenteId);

    @Query("select i.cursoId, i.estudianteId from InscripcionCurso i "
            + "join Curso c on c.id = i.cursoId "
            + "where c.docenteId = :docenteId and c.estado <> 'ELIMINADO' and i.estado = 'ACTIVA'")
    List<Object[]> findParesCursoEstudianteActivosPorDocente(@Param("docenteId") UUID docenteId);

    @Query(value = "select new cl.anatomix.dto.InscripcionDocenteFila("
            + "i.id, u.id, u.nombre, u.emailNormalizado, c.id, c.nombre, c.estado, c.fechaFinGeneral, "
            + "i.estado, i.inscritoEn, i.actualizadoEn, i.fechaLimiteIndividual, i.ampliacionComentario, i.version) "
            + "from InscripcionCurso i "
            + "join Usuario u on u.id = i.estudianteId "
            + "join Curso c on c.id = i.cursoId "
            + "where c.docenteId = :docenteId and c.estado <> 'ELIMINADO' "
            + "and (:estado = '' or i.estado = :estado) "
            + "and (:q = '' or lower(u.nombre) like lower(concat('%', :q, '%')) "
            + "or lower(u.emailNormalizado) like lower(concat('%', :q, '%')))",
            countQuery = "select count(i) from InscripcionCurso i "
            + "join Usuario u on u.id = i.estudianteId "
            + "join Curso c on c.id = i.cursoId "
            + "where c.docenteId = :docenteId and c.estado <> 'ELIMINADO' "
            + "and (:estado = '' or i.estado = :estado) "
            + "and (:q = '' or lower(u.nombre) like lower(concat('%', :q, '%')) "
            + "or lower(u.emailNormalizado) like lower(concat('%', :q, '%')))")
    Page<InscripcionDocenteFila> buscarInscripcionesDocente(@Param("docenteId") UUID docenteId,
            @Param("q") String q, @Param("estado") String estado, Pageable pageable);

    @Query(value = "select new cl.anatomix.dto.InscripcionDocenteFila("
            + "i.id, u.id, u.nombre, u.emailNormalizado, c.id, c.nombre, c.estado, c.fechaFinGeneral, "
            + "i.estado, i.inscritoEn, i.actualizadoEn, i.fechaLimiteIndividual, i.ampliacionComentario, i.version) "
            + "from InscripcionCurso i "
            + "join Usuario u on u.id = i.estudianteId "
            + "join Curso c on c.id = i.cursoId "
            + "where c.docenteId = :docenteId and c.estado <> 'ELIMINADO' and c.id = :cursoId "
            + "and (:estado = '' or i.estado = :estado) "
            + "and (:q = '' or lower(u.nombre) like lower(concat('%', :q, '%')) "
            + "or lower(u.emailNormalizado) like lower(concat('%', :q, '%')))",
            countQuery = "select count(i) from InscripcionCurso i "
            + "join Usuario u on u.id = i.estudianteId "
            + "join Curso c on c.id = i.cursoId "
            + "where c.docenteId = :docenteId and c.estado <> 'ELIMINADO' and c.id = :cursoId "
            + "and (:estado = '' or i.estado = :estado) "
            + "and (:q = '' or lower(u.nombre) like lower(concat('%', :q, '%')) "
            + "or lower(u.emailNormalizado) like lower(concat('%', :q, '%')))")
    Page<InscripcionDocenteFila> buscarInscripcionesDocentePorCurso(@Param("docenteId") UUID docenteId,
            @Param("cursoId") UUID cursoId, @Param("q") String q, @Param("estado") String estado, Pageable pageable);

    @Query("select new cl.anatomix.dto.InscripcionDocenteFila("
            + "i.id, u.id, u.nombre, u.emailNormalizado, c.id, c.nombre, c.estado, c.fechaFinGeneral, "
            + "i.estado, i.inscritoEn, i.actualizadoEn, i.fechaLimiteIndividual, i.ampliacionComentario, i.version) "
            + "from InscripcionCurso i "
            + "join Usuario u on u.id = i.estudianteId "
            + "join Curso c on c.id = i.cursoId "
            + "where i.id = :inscripcionId")
    Optional<InscripcionDocenteFila> buscarFilaPorInscripcionId(@Param("inscripcionId") UUID inscripcionId);
}
