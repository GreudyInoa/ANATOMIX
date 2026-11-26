package cl.anatomix.repository;

import java.util.UUID;
import cl.anatomix.entity.PerfilEstudiante;
import org.springframework.data.repository.Repository;

public interface PerfilEstudianteRepository extends Repository<PerfilEstudiante, UUID> {
    PerfilEstudiante save(PerfilEstudiante perfil);
}
