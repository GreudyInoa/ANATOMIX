package cl.anatomix.repository.mongo;

import cl.anatomix.entity.EventoExploracionDocument;
import java.util.Optional;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface EventoExploracionRepository extends MongoRepository<EventoExploracionDocument, String> {
    Optional<EventoExploracionDocument> findByEventoId(String eventoId);
    long countBySesionExploracionId(String sesionExploracionId);
}
