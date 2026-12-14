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
     * @throws org.springframework.web.server.ResponseStatusException 400 si los datos incumplen las reglas de validación; 409 si el correo ya está registrado.
     */
    UUID registrar(String nombre, String email, String password);

    /** Busca las credenciales y roles vigentes de una cuenta a partir de su correo normalizado. */
    Optional<CuentaAcceso> buscarPorCorreo(String email);

    /** Busca las credenciales, roles y época de sesión vigentes de una cuenta por su identificador. */
    Optional<CuentaAcceso> buscarPorId(UUID id);

    /**
     * Consulta los datos de perfil de la cuenta activa autenticada.
     *
     * @throws org.springframework.web.server.ResponseStatusException 404 si la cuenta no existe o no está activa.
     */
    PerfilOut consultarPerfil(UUID actor);

    /**
     * Actualiza nombre y correo de la cuenta activa verificando unicidad del correo electrónico.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si los datos son inválidos; 404 si la cuenta no existe o no está activa; 409 si el correo pertenece a otra cuenta.
     */
    PerfilOut actualizarPerfil(UUID actor, PerfilIn datos);

    /**
     * Actualiza la contraseña de la cuenta activa tras validar la contraseña actual mediante BCrypt.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si la contraseña actual no coincide; 404 si la cuenta no existe o no está activa.
     */
    void cambiarPassword(UUID actor, String passwordActual, String passwordNueva);
}
