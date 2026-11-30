package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

public record ApunteOut(
        UUID id,
        String titulo,
        String contenido,
        String categoriaAnatomica,
        UUID estructuraId,
        String estructuraNombre,
        Instant creadoEn,
        Instant actualizadoEn,
        Instant eliminadoEn,
        long version) {}
