package cl.anatomix.controller;

import cl.anatomix.dto.LoginIn;
import cl.anatomix.dto.RegistroIn;
import cl.anatomix.dto.SesionOut;
import cl.anatomix.security.UsuarioDeAcceso;
import cl.anatomix.service.IdentidadService;
import io.swagger.v3.oas.annotations.Parameter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.Set;
import java.util.UUID;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Registro de estudiantes y ciclo de la sesión de navegador, autenticada con cookie y CSRF. */
@RestController
@RequestMapping("/api/auth")
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
public class AuthController {
    private final IdentidadService identidades;
    private final AuthenticationManager autenticador;
    private final SecurityContextRepository contextos;
    private final CsrfTokenRepository tokens;
    private final SecurityContextLogoutHandler cierre;
    private final Duration timeoutSesion;

    public AuthController(IdentidadService identidades, AuthenticationManager autenticador,
            SecurityContextRepository contextos, CsrfTokenRepository tokens, SecurityContextLogoutHandler cierre,
            @Value("${server.servlet.session.timeout:30m}") Duration timeoutSesion) {
        this.identidades = identidades;
        this.autenticador = autenticador;
        this.contextos = contextos;
        this.tokens = tokens;
        this.cierre = cierre;
        this.timeoutSesion = timeoutSesion;
    }

    public record RegistroOut(UUID usuarioId) {}
    public record LoginOut(UUID usuarioId, String nombre, Set<String> capacidades, String destino) {}
    public record CsrfOut(String headerName, String token) {
        @Override
        public String toString() {
            return "CsrfOut[token privado]";
        }
    }

    @GetMapping("/csrf")
    public CsrfOut csrf(@Parameter(hidden = true) CsrfToken token) {
        return new CsrfOut(token.getHeaderName(), token.getToken());
    }

    @PostMapping("/registro")
    @ResponseStatus(HttpStatus.CREATED)
    public RegistroOut registrar(@Valid @RequestBody RegistroIn registro) {
        return new RegistroOut(identidades.registrar(registro.nombre(), registro.email(), registro.password()));
    }

    /** La navegación se entrega una vez en la respuesta. El servidor solo conserva la identidad. */
    @PostMapping("/login")
    public LoginOut entrar(@Valid @RequestBody LoginIn login, HttpServletRequest request, HttpServletResponse response) {
        Authentication verificada = autenticador.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(login.email(), login.password()));
        UsuarioDeAcceso usuarioVerificado = (UsuarioDeAcceso) verificada.getPrincipal();
        SesionOut sesion = usuarioVerificado.sesion();
        request.changeSessionId();
        request.getSession().setMaxInactiveInterval(Math.toIntExact(timeoutSesion.toSeconds()));
        tokens.saveToken(null, request, response);
        var contexto = SecurityContextHolder.createEmptyContext();
        contexto.setAuthentication(UsuarioDeAcceso.autenticacion(sesion, usuarioVerificado.epocaSesion()));
        SecurityContextHolder.setContext(contexto);
        contextos.saveContext(contexto, request, response);
        return new LoginOut(sesion.usuarioId(), sesion.nombre(), sesion.capacidades(),
                login.retorno() == null ? "/catalogo" : login.retorno());
    }

    @GetMapping("/me")
    public SesionOut consultarSesion(@Parameter(hidden = true) @AuthenticationPrincipal SesionOut sesion) {
        return sesion;
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void salir(Authentication autenticacion, HttpServletRequest request, HttpServletResponse response) {
        cierre.logout(request, response, autenticacion);
        var cookie = ResponseCookie.from("JSESSIONID", "").path("/").maxAge(0).httpOnly(true)
                .sameSite("Lax").secure(request.isSecure() || request.getServletContext().getSessionCookieConfig().isSecure())
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
