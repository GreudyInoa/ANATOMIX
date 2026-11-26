package cl.anatomix.repository;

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

public interface SolicitudDocenteRepository extends JpaRepository<SolicitudDocente, UUID> {
    Optional<SolicitudDocente> findFirstBySolicitanteIdOrderByCreadoEnDescIdDesc(UUID solicitanteId);
    boolean existsBySolicitanteIdAndEstado(UUID solicitanteId, EstadoSolicitud estado);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from SolicitudDocente s where s.id = :id")
    Optional<SolicitudDocente> bloquear(UUID id);

    @Query("""
        select s from SolicitudDocente s
        where (:estado is null or s.estado = :estado)
          and locate(lower(:texto), lower(s.institucion)) > 0
        """)
    Page<SolicitudDocente> buscar(EstadoSolicitud estado, String texto, Pageable pageable);
}
