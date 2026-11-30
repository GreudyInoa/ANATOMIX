package cl.anatomix.controller;

import cl.anatomix.dto.PasswordIn;
import cl.anatomix.dto.PerfilIn;
import cl.anatomix.dto.PerfilOut;
import cl.anatomix.dto.SesionOut;
import cl.anatomix.service.IdentidadService;
import io.swagger.v3.oas.annotations.Parameter;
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

/** Consulta y actualiza exclusivamente la cuenta autenticada. */
@RestController
@RequestMapping("/api/me")
public class PerfilController {
    private final IdentidadService identidades;

    public PerfilController(IdentidadService identidades) {
        this.identidades = identidades;
    }

    @GetMapping
    public PerfilOut consultar(@Parameter(hidden = true) @AuthenticationPrincipal SesionOut sesion,
            HttpServletResponse response) {
        noGuardar(response);
        return identidades.consultarPerfil(sesion.usuarioId());
    }

    @PutMapping
    public PerfilOut actualizar(@Parameter(hidden = true) @AuthenticationPrincipal SesionOut sesion,
            @Valid @RequestBody PerfilIn datos, HttpServletResponse response) {
        noGuardar(response);
        return identidades.actualizarPerfil(sesion.usuarioId(), datos);
    }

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
