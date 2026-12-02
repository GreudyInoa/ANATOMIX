package cl.anatomix.service;

import java.util.Optional;
import java.util.UUID;
import cl.anatomix.dto.CuentaAcceso;
import cl.anatomix.dto.PerfilIn;
import cl.anatomix.dto.PerfilOut;

/**
 * Contrato de servicio del módulo de identidad para registro estudiantil, resolución de
 * credenciales para Spring Security y autogestión del perfil y contraseña de la cuenta permanente.
 */
public interface IdentidadService {

    /**
     * Registra una nueva cuenta pública asignando exclusivamente el rol {@code ESTUDIANTE} y su
     * perfil estudiantil inicial.
     *
     * @param nombre nombre visible de la persona usuaria.
     * @param email correo electrónico (se normaliza antes de persistir).
     * @param password contraseña en texto plano validada y codificada con BCrypt.
     * @return identificador UUID de la nueva cuenta.
     * @throws org.springframework.web.server.ResponseStatusException 400 si los datos incumplen las reglas de validación; 409 si el correo ya está registrado.
     */
    UUID registrar(String nombre, String email, String password);

    /**
     * Busca las credenciales y roles vigentes de una cuenta a partir de su correo normalizado.
     *
     * @param email correo electrónico ingresado en autenticación.
     * @return cuenta de acceso si existe; vacío en caso contrario.
     */
    Optional<CuentaAcceso> buscarPorCorreo(String email);

    /**
     * Busca las credenciales, roles y época de sesión vigentes de una cuenta por su identificador.
     *
     * @param id identificador único del usuario.
     * @return cuenta de acceso si existe; vacío en caso contrario.
     */
    Optional<CuentaAcceso> buscarPorId(UUID id);

    /**
     * Consulta los datos de perfil de la cuenta activa autenticada.
     *
     * @param actor identificador del usuario autenticado.
     * @return perfil vigente de la cuenta.
     * @throws org.springframework.web.server.ResponseStatusException 404 si la cuenta no existe o no está activa.
     */
    PerfilOut consultarPerfil(UUID actor);

    /**
     * Actualiza nombre y correo de la cuenta activa verificando unicidad del correo electrónico.
     *
     * @param actor identificador del usuario autenticado.
     * @param datos nuevos valores de perfil validados.
     * @return perfil actualizado.
     * @throws org.springframework.web.server.ResponseStatusException 400 si los datos son inválidos; 404 si la cuenta no existe o no está activa; 409 si el correo pertenece a otra cuenta.
     */
    PerfilOut actualizarPerfil(UUID actor, PerfilIn datos);

    /**
     * Actualiza la contraseña de la cuenta activa tras validar la contraseña actual mediante BCrypt.
     *
     * @param actor identificador del usuario autenticado.
     * @param passwordActual contraseña actual en texto plano.
     * @param passwordNueva nueva contraseña en texto plano que será codificada con BCrypt.
     * @throws org.springframework.web.server.ResponseStatusException 400 si la contraseña actual no coincide; 404 si la cuenta no existe o no está activa.
     */
    void cambiarPassword(UUID actor, String passwordActual, String passwordNueva);
}
