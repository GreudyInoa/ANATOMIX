package cl.anatomix.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import cl.anatomix.entity.EstadoSolicitud;
import cl.anatomix.entity.SolicitudDocente;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SolicitudDocenteRepository extends JpaRepository<SolicitudDocente, UUID> {
    Optional<SolicitudDocente> findFirstBySolicitanteIdOrderByCreadoEnDescIdDesc(UUID solicitanteId);
    List<SolicitudDocente> findBySolicitanteIdOrderByCreadoEnDescIdDesc(UUID solicitanteId);
    List<SolicitudDocente> findBySolicitanteIdInOrderByCreadoEnDescIdDesc(Collection<UUID> solicitanteIds);
    List<SolicitudDocente> findByDecididoEnIsNotNullOrderByDecididoEnDesc();
    boolean existsBySolicitanteIdAndEstado(UUID solicitanteId, EstadoSolicitud estado);
    long countByEstado(EstadoSolicitud estado);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from SolicitudDocente s where s.id = :id")
    Optional<SolicitudDocente> bloquear(UUID id);

    @Query("""
        select s from SolicitudDocente s
        where (:estado is null or s.estado = :estado)
          and (
            :texto = ''
            or locate(lower(:texto), lower(s.institucion)) > 0
            or locate(lower(:texto), lower(s.correoInstitucional)) > 0
            or exists (
                select 1 from Usuario u
                where u.id = s.solicitanteId
                  and (locate(lower(:texto), lower(u.nombre)) > 0
                    or locate(lower(:texto), lower(u.emailNormalizado)) > 0)
            )
          )
        """)
    Page<SolicitudDocente> buscar(@Param("estado") EstadoSolicitud estado, @Param("texto") String texto, Pageable pageable);
}
