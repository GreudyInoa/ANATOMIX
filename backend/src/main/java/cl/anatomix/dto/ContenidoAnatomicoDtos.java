package cl.anatomix.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.time.Instant;
import com.fasterxml.jackson.databind.JsonNode;

public final class ContenidoAnatomicoDtos {
    private ContenidoAnatomicoDtos() {}

    public record Estructura(
            @NotBlank @Size(max = 220) String nombre,
            @NotBlank @Size(max = 2000) String descripcion,
            @NotBlank @Size(max = 4000) String funcion,
            @NotBlank String capa,
            @NotNull List<@NotBlank @Size(max = 1000) String> datosClave,
            @NotBlank @Size(max = 4000) String informacionAmpliada,
            @NotBlank @Size(max = 2000) String relacionAnatomica,
            @NotNull List<@NotBlank String> enfermedadesIds,
            List<Fuente> fuentes) {}

    public record Fuente(String nombre, String url, Instant consultadoEn, String revision,
            List<String> campos, boolean adaptado) {}

    public record Sugerencia(UUID id, String descripcion, String funcion, List<String> datosClave,
            List<cl.anatomix.service.impl.MedlinePlusService.Tema> enfermedades,
            List<Fuente> fuentes, List<String> avisos) {}

    public record Edicion(
            @NotBlank @Size(max = 2000) String descripcion,
            @NotBlank @Size(max = 4000) String funcion,
            @NotNull List<@NotBlank @Size(max = 1000) String> datosClave,
            @NotNull List<@NotBlank String> enfermedadesIds,
            long version,
            UUID sugerenciaId) {}

    public record Modelo(Map<String, Estructura> estructuras, Map<String, JsonNode> enfermedades) {}
    public record Detalle(String estructuraId, String meshKey, Estructura contenido, long version) {}
}
