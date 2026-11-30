package cl.anatomix.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Representación segura de una actividad educativa para la biblioteca docente y el consumo estudiantil.
 * Nunca expone respuestas correctas ni retroalimentación fuera del contexto docente autorizado.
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
