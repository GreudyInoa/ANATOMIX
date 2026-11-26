package cl.anatomix.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ActividadOut(UUID id, String titulo, String descripcion, String estado, UUID unidadId,
        UUID docenteId, long version, Instant creadoEn, Instant actualizadoEn, List<PreguntaOut> preguntas) {
    public record PreguntaOut(UUID id, String enunciado, String explicacion, BigDecimal puntos,
            int orden, List<OpcionOut> opciones) {}
    public record OpcionOut(UUID id, String texto, int orden, Boolean correcta) {}
}
