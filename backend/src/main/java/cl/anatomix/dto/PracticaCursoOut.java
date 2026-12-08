package cl.anatomix.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Vista docente de una práctica educativa vinculada a un curso privado.
 *
 * @param id identificador de la actividad de práctica.
 * @param cursoId identificador del curso consultado.
 * @param titulo título de la práctica.
 * @param descripcion descripción o instrucciones.
 * @param tipoPractica modalidad de la práctica.
 * @param modo modo de publicación de la actividad.
 * @param estado estado editorial actual.
 * @param orden orden de presentación dentro del curso.
 * @param version versión optimista vigente.
 * @param modeloId identificador opcional del modelo anatómico asociado.
 * @param modeloNombre nombre de la unidad o modelo anatómico.
 * @param modeloSlug slug de la unidad anatómica.
 * @param estructuras lista de estructuras anatómicas vinculadas.
 * @param cantidadPreguntas cantidad de preguntas configuradas.
 * @param exclusivaDelCurso indica si pertenece en exclusiva a este curso.
 * @param compartida indica si es reutilizada en biblioteca o varios cursos.
 * @param cantidadCursosVinculados número de cursos activos que la vinculan.
 * @param tieneIntentos indica si existen entregas previas registradas.
 * @param puedeEditar indica si puede editarse en su estado actual.
 * @param puedeEliminar indica si puede eliminarse lógicamente desde el curso.
 * @param creadoEn instante de creación.
 * @param actualizadoEn instante de última modificación.
 * @param agregadoEn instante de asociación al curso.
 * @param preguntas lista de preguntas incluidas en el detalle docente.
 */
public record PracticaCursoOut(
        UUID id,
        UUID cursoId,
        String titulo,
        String descripcion,
        String tipoPractica,
        String modo,
        String estado,
        int orden,
        long version,
        UUID modeloId,
        String modeloNombre,
        String modeloSlug,
        List<EstructuraOut> estructuras,
        int cantidadPreguntas,
        Integer preguntasObjetivo,
        String origenIncorporacion,
        boolean disponibleBiblioteca,
        boolean exclusivaDelCurso,
        boolean compartida,
        int cantidadCursosVinculados,
        boolean tieneIntentos,
        boolean puedeEditar,
        boolean puedeEliminar,
        Instant creadoEn,
        Instant actualizadoEn,
        Instant agregadoEn,
        List<PreguntaOut> preguntas) {

    public record EstructuraOut(UUID id, String nombre) {}

    public record PreguntaOut(
            UUID id,
            String tipo,
            String enunciado,
            String explicacion,
            BigDecimal puntos,
            int orden,
            boolean seleccionMultiple,
            List<OpcionOut> opciones) {}

    public record OpcionOut(UUID id, String texto, int orden, boolean correcta) {}
}
