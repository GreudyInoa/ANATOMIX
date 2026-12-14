package cl.anatomix.dto;

import java.util.Set;
import java.util.UUID;

public record PerfilOut(UUID usuarioId, String nombre, String email, Set<String> capacidades) {
    public PerfilOut {
        capacidades = Set.copyOf(capacidades);
    }
}
