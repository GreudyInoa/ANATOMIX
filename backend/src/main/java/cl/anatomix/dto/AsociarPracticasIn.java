package cl.anatomix.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public record AsociarPracticasIn(
        @NotEmpty(message = "Selecciona al menos una actividad existente.")
        @Size(max = 50, message = "Puedes asociar hasta 50 actividades a la vez.")
        List<@NotNull(message = "El identificador de actividad no puede ser nulo.") UUID> actividadIds,
        @Size(max = 20, message = "Modo de incorporación inválido.")
        String modoIncorporacion,
        Boolean guardarEnBiblioteca) {

    public AsociarPracticasIn(List<UUID> actividadIds) {
        this(actividadIds, null, null);
    }

    public boolean esCopia() {
        return modoIncorporacion != null && "COPIA".equalsIgnoreCase(modoIncorporacion.trim());
    }

    public boolean conservarEnBiblioteca() {
        return Boolean.TRUE.equals(guardarEnBiblioteca);
    }
}
