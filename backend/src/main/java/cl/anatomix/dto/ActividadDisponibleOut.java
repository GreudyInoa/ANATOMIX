package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

/**
 * Actividad propia elegible para vincular a un curso desde el selector «Añadir existente».
 *
 * @param id identificador de la actividad.
 * @param titulo título de la actividad.
 * @param descripcion descripción de la actividad.
 * @param tipoPractica modalidad de la práctica ({@code QUIZ}, {@code VERDADERO_FALSO} o {@code MIXTA}).
 * @param modo modo de publicación de la actividad.
 * @param estado estado editorial vigente.
 * @param modeloId identificador opcional del modelo anatómico vinculado.
 * @param modeloNombre nombre de la unidad o modelo anatómico asociado.
 * @param modeloSlug slug de la unidad anatómica asociada.
 * @param cantidadPreguntas cantidad de preguntas configuradas.
 * @param cantidadEstructuras cantidad de estructuras anatómicas asociadas.
 * @param cantidadCursosVinculados número de cursos activos vinculados.
 * @param compatibleConCurso indica si su anatomía es compatible con la del curso destino.
 * @param motivoIncompatibilidad motivo legible cuando {@code compatibleConCurso} es {@code false}.
 * @param actualizadoEn fecha de última actualización.
 */
public record ActividadDisponibleOut(
        UUID id,
        String titulo,
        String descripcion,
        String tipoPractica,
        String modo,
        String estado,
        UUID modeloId,
        String modeloNombre,
        String modeloSlug,
        int cantidadPreguntas,
        Integer preguntasObjetivo,
        int cantidadEstructuras,
        int cantidadCursosVinculados,
        boolean compatibleConCurso,
        String motivoIncompatibilidad,
        Instant actualizadoEn) {}
