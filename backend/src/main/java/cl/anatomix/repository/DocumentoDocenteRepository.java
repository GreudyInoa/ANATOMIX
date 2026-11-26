package cl.anatomix.repository;

import java.util.Optional;
import java.util.UUID;
import cl.anatomix.entity.DocumentoDocente;
import org.springframework.data.repository.Repository;

public interface DocumentoDocenteRepository extends Repository<DocumentoDocente, UUID> {
    DocumentoDocente save(DocumentoDocente documento);
    Optional<DocumentoDocente> findById(UUID solicitudId);
}
