package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

/**
 * Representación pública autorizada de un material o video del curso.
 * Nunca expone la ruta física privada ni entidades JPA.
 *
 * @param id identificador del recurso del curso.
 * @param cursoId identificador del curso propietario.
 * @param subtipo subtipo del material ({@code ARCHIVO} o {@code VIDEO_YOUTUBE}).
 * @param titulo título del material.
 * @param descripcion descripción opcional del material.
 * @param estado estado editorial del recurso.
 * @param version versión optimista vigente.
 * @param modeloId identificador opcional del modelo anatómico asociado.
 * @param modeloNombre nombre de la unidad o modelo anatómico asociado.
 * @param estructuraId identificador opcional de la estructura anatómica asociada.
 * @param estructuraNombre nombre de la estructura anatómica asociada.
 * @param urlExterna enlace externo normalizado cuando corresponde a video.
 * @param youtubeVideoId identificador de video de YouTube cuando corresponde.
 * @param nombreOriginal nombre original sanitizado del archivo cuando corresponde.
 * @param mimeType tipo MIME canónico del archivo cuando corresponde.
 * @param tamanoBytes tamaño en bytes del archivo cuando corresponde.
 * @param creadoEn instante de creación.
 * @param actualizadoEn instante de última modificación.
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
