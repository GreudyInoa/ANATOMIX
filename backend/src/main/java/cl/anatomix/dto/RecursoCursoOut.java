package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

/**
 * Representación pública autorizada de un material o video del curso.
 * Nunca expone la ruta física privada ni entidades JPA.
 */
public record RecursoCursoOut(
        UUID id,
        UUID cursoId,
        String subtipo,
        String titulo,
        String descripcion,
        String estado,
        long version,
        UUID modeloId,
        String modeloNombre,
        UUID estructuraId,
        String estructuraNombre,
        String urlExterna,
        String youtubeVideoId,
        String nombreOriginal,
        String mimeType,
        Long tamanoBytes,
        Instant creadoEn,
        Instant actualizadoEn) {}
