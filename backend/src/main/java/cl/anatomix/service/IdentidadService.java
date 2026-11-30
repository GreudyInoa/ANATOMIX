package cl.anatomix.service;

import java.util.Optional;
import java.util.UUID;
import cl.anatomix.dto.CuentaAcceso;
import cl.anatomix.dto.PerfilIn;
import cl.anatomix.dto.PerfilOut;

/** Registro de estudiantes y consulta de credenciales actuales para Spring Security. */
public interface IdentidadService {
    UUID registrar(String nombre, String email, String password);
    Optional<CuentaAcceso> buscarPorCorreo(String email);
    Optional<CuentaAcceso> buscarPorId(UUID id);
    PerfilOut consultarPerfil(UUID actor);
    PerfilOut actualizarPerfil(UUID actor, PerfilIn datos);
    void cambiarPassword(UUID actor, String passwordActual, String passwordNueva);
}
