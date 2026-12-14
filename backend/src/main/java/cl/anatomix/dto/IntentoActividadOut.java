package cl.anatomix.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public record IntentoActividadOut(UUID id, BigDecimal puntaje, BigDecimal maximo, List<RespuestaOut> respuestas) {

    public record RespuestaOut(
            UUID preguntaId,
            boolean correcta,
            BigDecimal puntos,
            UUID opcionCorrectaId,
            List<UUID> opcionesCorrectasIds,
            String explicacion) {}
}
