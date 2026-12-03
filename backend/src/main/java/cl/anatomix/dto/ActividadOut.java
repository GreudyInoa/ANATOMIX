package cl.anatomix.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Representación segura de una actividad educativa para la biblioteca docente y el consumo estudiantil.
 * Nunca expone respuestas correctas ni retroalimentación fuera del contexto docente autorizado.
 *
 * @param id identificador único de la actividad.
 * @param titulo título de la actividad.
 * @param descripcion descripción o instrucciones.
 * @param estado estado editorial actual.
 * @param tipoPractica modalidad de la práctica.
 * @param modo modo de publicación ({@code PUBLICA}, {@code CURSO} o {@code EXAMEN_CURSO}).
 * @param unidadId identificador de la unidad anatómica asociada.
 * @param modeloId identificador opcional del modelo anatómico asociado.
 * @param modeloNombre nombre de la unidad/modelo anatómico.
 * @param modeloSlug slug de la unidad anatómica.
 * @param estructuras lista de estructuras anatómicas vinculadas.
 * @param cantidadPreguntas número de preguntas configuradas.
 * @param cantidadCursosVinculados número de cursos activos que usan la actividad.
 * @param tieneIntentos indica si existen entregas previas registradas.
 * @param puedeEditar indica si el actor puede editar la actividad en su estado actual.
 * @param puedeEliminar indica si la actividad puede darse de baja lógicamente.
 * @param docenteId identificador del usuario docente o administrador creador.
 * @param version versión optimista vigente.
 * @param creadoEn instante de creación.
 * @param actualizadoEn instante de última modificación.
 * @param preguntas lista de preguntas incluidas en el detalle (sin soluciones en vista estudiantil).
 */
public record ActividadOut(
        UUID id,
        String titulo,
        String descripcion,
        String estado,
        String tipoPractica,
        String modo,
        UUID unidadId,
        UUID modeloId,
        String modeloNombre,
        String modeloSlug,
        List<EstructuraOut> estructuras,
        int cantidadPreguntas,
        int cantidadCursosVinculados,
        boolean tieneIntentos,
        boolean puedeEditar,
        boolean puedeEliminar,
        UUID docenteId,
        long version,
        Instant creadoEn,
        Instant actualizadoEn,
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

    public record OpcionOut(UUID id, String texto, int orden, Boolean correcta) {}
}
