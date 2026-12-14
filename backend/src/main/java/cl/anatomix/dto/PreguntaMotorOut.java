package cl.anatomix.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/** Pregunta serializada; en intentos estudiantiles activos, {@code explicacion} y {@code correcta} se envían como {@code null}. */
public record PreguntaMotorOut(
        UUID id,
        String tipo,
        String enunciado,
        String explicacion,
        BigDecimal puntos,
        int orden,
        boolean seleccionMultiple,
        int cantidadRespuestasCorrectas,
        List<OpcionOut> opciones) {

    public record OpcionOut(
            UUID id,
            String texto,
            int orden,
            Boolean correcta) {}
}
