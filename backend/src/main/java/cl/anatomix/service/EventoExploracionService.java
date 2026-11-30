package cl.anatomix.service;

import cl.anatomix.dto.EventoExploracionIn;
import cl.anatomix.dto.EventoExploracionOut;
import java.util.UUID;

public interface EventoExploracionService {
    EventoExploracionOut registrar(UUID actorId, EventoExploracionIn entrada);
}
