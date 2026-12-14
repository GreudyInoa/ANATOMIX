package cl.anatomix.service;

import java.util.UUID;

/**
 * Contrato de servicio interno para la provisión controlada y única de la cuenta administrativa
 * inicial fuera de las rutas públicas de registro.
 */
public interface ProvisionAdminService {

    /**
     * Crea la cuenta inicial con rol {@code ADMIN} si la provisión única todavía permanece abierta.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si los datos son inválidos; 409 si la provisión ya fue cerrada o ya existe un administrador.
     */
    UUID provisionar(String email, String password);
}
