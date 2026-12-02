package cl.anatomix.controller;

import cl.anatomix.dto.PasswordIn;
import cl.anatomix.dto.PerfilIn;
import cl.anatomix.dto.PerfilOut;
import cl.anatomix.dto.SesionOut;
import cl.anatomix.service.IdentidadService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Controlador REST del módulo de identidad para consultar y actualizar el perfil propio y la
 * contraseña de la cuenta autenticada.
 *
 * <p>Opera exclusivamente sobre la identidad resuelta en la sesión ({@code /api/me}), añadiendo
 * siempre {@code Cache-Control: no-store} y delegando persistencia y validación de contraseña
 * actual en {@link IdentidadService}.
 */
@Tag(name = "Autenticación y perfil")
@RestController
@RequestMapping("/api/me")
public class PerfilController {
    private final IdentidadService identidades;

    public PerfilController(IdentidadService identidades) {
        this.identidades = identidades;
    }

    /**
     * Consulta los datos de perfil de la cuenta autenticada.
     *
     * @param sesion sesión autenticada del usuario titular.
     * @param response respuesta HTTP en la que se fuerza {@code Cache-Control: no-store}.
     * @return información vigente del perfil propio.
     */
    @Operation(summary = "Consultar perfil de la cuenta autenticada",
            description = "Devuelve nombre, correo normalizado y capacidades del usuario en sesión con Cache-Control: no-store.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Perfil propio vigente"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa")
    })
    @GetMapping
    public PerfilOut consultar(@Parameter(hidden = true) @AuthenticationPrincipal SesionOut sesion,
            HttpServletResponse response) {
        noGuardar(response);
        return identidades.consultarPerfil(sesion.usuarioId());
    }

    /**
     * Actualiza los campos editables del perfil de la cuenta autenticada.
     *
     * @param sesion sesión autenticada del usuario titular.
     * @param datos nuevos valores validados del perfil.
     * @param response respuesta HTTP en la que se fuerza {@code Cache-Control: no-store}.
     * @return perfil actualizado.
     */
    @Operation(summary = "Actualizar nombre y correo del perfil propio",
            description = "Actualiza datos propios sin modificar roles ni privilegios. Exige CSRF vigente.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Perfil actualizado"),
            @ApiResponse(responseCode = "400", description = "Datos inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Token CSRF ausente o inválido"),
            @ApiResponse(responseCode = "409", description = "El correo ya pertenece a otra cuenta")
    })
    @PutMapping
    public PerfilOut actualizar(@Parameter(hidden = true) @AuthenticationPrincipal SesionOut sesion,
            @Valid @RequestBody PerfilIn datos, HttpServletResponse response) {
        noGuardar(response);
        return identidades.actualizarPerfil(sesion.usuarioId(), datos);
    }

    /**
     * Cambia la contraseña de la cuenta autenticada validando previamente la contraseña actual.
     *
     * @param sesion sesión autenticada del usuario titular.
     * @param datos contraseña actual y nueva contraseña validada.
     * @param response respuesta HTTP en la que se fuerza {@code Cache-Control: no-store}.
     */
    @Operation(summary = "Cambiar contraseña de la cuenta autenticada",
            description = "Valida la contraseña actual, aplica política de longitud/bytes UTF-8 y BCrypt, conservando la sesión vigente.")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Contraseña actualizada correctamente"),
            @ApiResponse(responseCode = "400", description = "Contraseña actual incorrecta o nueva contraseña inválida"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Token CSRF ausente o inválido")
    })
    @PatchMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cambiarPassword(@Parameter(hidden = true) @AuthenticationPrincipal SesionOut sesion,
            @Valid @RequestBody PasswordIn datos, HttpServletResponse response) {
        noGuardar(response);
        identidades.cambiarPassword(sesion.usuarioId(), datos.passwordActual(), datos.passwordNueva());
    }

    private static void noGuardar(HttpServletResponse response) {
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
    }
}
