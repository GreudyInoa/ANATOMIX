package cl.anatomix.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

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
