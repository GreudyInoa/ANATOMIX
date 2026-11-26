package cl.anatomix.repository;

import cl.anatomix.entity.IntentoActividad;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface IntentoActividadRepository extends JpaRepository<IntentoActividad, UUID> {
    boolean existsByUsuarioIdAndActividadId(UUID usuarioId, UUID actividadId);
    boolean existsByActividadId(UUID actividadId);
}
