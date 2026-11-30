package cl.anatomix.service;

import java.util.UUID;

/** Operación exclusivamente local (sin HTTP) para recuperar una cuenta ADMIN activa existente. */
public interface RecuperacionAdminService {
    /**
     * Reemplaza la contraseña, invalida las sesiones previas y audita la operación en una sola transacción.
     *
     * @return UUID de la cuenta recuperada
     */
    UUID recuperar(String email, String operador, String passwordNueva);
}
