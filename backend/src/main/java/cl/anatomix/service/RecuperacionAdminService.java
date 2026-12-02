package cl.anatomix.service;

import java.util.UUID;

/**
 * Contrato de servicio exclusivamente local (sin exposición HTTP) para recuperar el acceso de una
 * cuenta administrativa activa existente.
 */
public interface RecuperacionAdminService {

    /**
     * Reemplaza la contraseña de una cuenta {@code ADMIN} activa, incrementa su época de sesión
     * para invalidar sesiones previas y registra la auditoría en la misma transacción.
     *
     * @param email correo electrónico de la cuenta administrativa a recuperar.
     * @param operador identificador del operador local que ejecuta el procedimiento.
     * @param passwordNueva nueva contraseña en texto plano validada con las reglas vigentes.
     * @return identificador UUID de la cuenta recuperada.
     * @throws cl.anatomix.exception.RecuperacionAdminException si la clave incumple reglas de seguridad, el operador es inválido o no existe una cuenta {@code ADMIN} activa con ese correo.
     */
    UUID recuperar(String email, String operador, String passwordNueva);
}
