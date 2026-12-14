package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

/** Material o video autorizado de un curso; nunca expone rutas físicas privadas. */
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
