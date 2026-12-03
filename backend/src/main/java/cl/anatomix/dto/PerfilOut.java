package cl.anatomix.dto;

import java.util.Set;
import java.util.UUID;

/**
 * Información propia de cuenta; nunca contiene credenciales.
 *
 * @param usuarioId identificador único del usuario autenticado.
 * @param nombre nombre visible de la cuenta.
 * @param email correo electrónico normalizado.
 * @param capacidades conjunto inmutable de roles vigentes.
 */
public record PerfilOut(UUID usuarioId, String nombre, String email, Set<String> capacidades) {
    public PerfilOut {
        capacidades = Set.copyOf(capacidades);
    }
}
