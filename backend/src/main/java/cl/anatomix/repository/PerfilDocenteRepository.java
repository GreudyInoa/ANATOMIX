package cl.anatomix.repository;

import java.util.Optional;
import java.util.UUID;
import cl.anatomix.entity.PerfilDocente;
import org.springframework.data.repository.Repository;

public interface PerfilDocenteRepository extends Repository<PerfilDocente, UUID> {
    PerfilDocente save(PerfilDocente perfil);
    Optional<PerfilDocente> findById(UUID usuarioId);
}
