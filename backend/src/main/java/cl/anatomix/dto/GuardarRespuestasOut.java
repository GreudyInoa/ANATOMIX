package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

public record GuardarRespuestasOut(
        UUID intentoId,
        long version,
        Instant guardadoEn,
        Instant ahoraServidor,
        int preguntasRespondidas) {}
