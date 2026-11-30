package cl.anatomix.repository;

import java.util.List;
import java.util.UUID;
import cl.anatomix.entity.AuditoriaRecuperacionAdmin;
import org.springframework.data.repository.Repository;

public interface AuditoriaRecuperacionAdminRepository extends Repository<AuditoriaRecuperacionAdmin, UUID> {
    AuditoriaRecuperacionAdmin save(AuditoriaRecuperacionAdmin registro);
    List<AuditoriaRecuperacionAdmin> findAllByOrderByRecuperadoEnDesc();
}
