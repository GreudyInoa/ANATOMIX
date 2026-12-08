package cl.anatomix.repository;

import cl.anatomix.entity.Curso;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CursoRepository extends JpaRepository<Curso, UUID> {
    @Query("select c from Curso c where c.docenteId = :actor and c.estado <> 'ELIMINADO' "
            + "and (:estado = '' "
            + "or (:estado = 'BORRADOR' and c.estado = 'BORRADOR') "
            + "or (:estado = 'PUBLICADO' and c.estado = 'PUBLICADO' and (c.fechaFinGeneral is null or c.fechaFinGeneral > :ahora)) "
            + "or (:estado = 'FINALIZADO' and c.estado = 'PUBLICADO' and c.fechaFinGeneral is not null and c.fechaFinGeneral <= :ahora)) "
            + "and (lower(c.nombre) like lower(concat('%', :q, '%')) or lower(c.descripcion) like lower(concat('%', :q, '%')))")
    Page<Curso> buscarActivos(@Param("actor") UUID actor, @Param("q") String q,
            @Param("estado") String estado, @Param("ahora") Instant ahora, Pageable pageable);

    default Page<Curso> buscarActivos(UUID actor, String q, String estado, Pageable pageable) {
        return buscarActivos(actor, q, estado, Instant.now(), pageable);
    }

    @Query("select c from Curso c where c.docenteId = :actor and c.estado = 'ELIMINADO' "
            + "and (lower(c.nombre) like lower(concat('%', :q, '%')) or lower(c.descripcion) like lower(concat('%', :q, '%')))")
    Page<Curso> buscarEliminados(@Param("actor") UUID actor, @Param("q") String q, Pageable pageable);

    boolean existsByDocenteIdAndNombreIgnoreCaseAndEstadoNotAndIdNot(UUID docenteId, String nombre,
            String estado, UUID id);

    long countByDocenteIdAndEstado(UUID docenteId, String estado);

    long countByDocenteIdAndEstadoNot(UUID docenteId, String estado);

    List<Curso> findByDocenteIdAndEstadoNotOrderByNombreAsc(UUID docenteId, String estado);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Curso c where c.id = :id")
    Optional<Curso> bloquearPorId(@Param("id") UUID id);

    @Query("select c.id from Curso c "
            + "where c.estado = 'ELIMINADO' and c.eliminadoEn is not null and c.eliminadoEn <= :corte "
            + "order by c.eliminadoEn asc, c.id asc")
    List<UUID> findIdsVencidosParaPurga(@Param("corte") Instant corte, Pageable pageable);
}
