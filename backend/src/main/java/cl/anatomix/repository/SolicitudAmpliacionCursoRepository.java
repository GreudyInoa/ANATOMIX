package cl.anatomix.repository;

import cl.anatomix.entity.SolicitudAmpliacionCurso;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SolicitudAmpliacionCursoRepository extends JpaRepository<SolicitudAmpliacionCurso, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from SolicitudAmpliacionCurso s where s.id = :id")
    Optional<SolicitudAmpliacionCurso> bloquearPorId(@Param("id") UUID id);

    boolean existsByInscripcionIdAndEstado(UUID inscripcionId, String estado);

    List<SolicitudAmpliacionCurso> findByInscripcionIdOrderByCreadoEnDesc(UUID inscripcionId);

    List<SolicitudAmpliacionCurso> findByInscripcionIdInOrderByCreadoEnDesc(Collection<UUID> inscripcionIds);

    @Query("select s from SolicitudAmpliacionCurso s "
            + "join Curso c on c.id = s.cursoId "
            + "where c.docenteId = :docenteId and c.estado <> 'ELIMINADO' "
            + "and (:cursoId is null or s.cursoId = :cursoId) "
            + "and (:estado = '' or s.estado = :estado) "
            + "order by case when s.estado = 'PENDIENTE' then 0 else 1 end asc, s.creadoEn desc")
    List<SolicitudAmpliacionCurso> buscarPorDocente(
            @Param("docenteId") UUID docenteId,
            @Param("cursoId") UUID cursoId,
            @Param("estado") String estado);
}
