package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

public record EventoExploracionOut(
        UUID eventoId,
        String tipoEvento,
        Instant ocurridoEn,
        boolean duplicado
) {}
