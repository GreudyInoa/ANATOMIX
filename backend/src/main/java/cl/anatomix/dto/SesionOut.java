package cl.anatomix.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.io.Serializable;
import java.security.Principal;
import java.util.Set;
import java.util.UUID;

/**
 * Identidad pública de sesión. Contiene únicamente los datos que necesita el cliente.
 *
 * @param usuarioId identificador único del usuario autenticado.
 * @param nombre nombre visible de la persona usuaria.
 * @param capacidades conjunto inmutable de roles vigentes.
 */
public record SesionOut(UUID usuarioId, String nombre, Set<String> capacidades) implements Principal, Serializable {
    public SesionOut {
        capacidades = Set.copyOf(capacidades);
    }

    public static SesionOut desde(CuentaAcceso cuenta) {
        return new SesionOut(cuenta.id(), cuenta.nombre(), cuenta.capacidades());
    }

    @Override
    @JsonIgnore
    public String getName() {
        return usuarioId.toString();
    }
}
