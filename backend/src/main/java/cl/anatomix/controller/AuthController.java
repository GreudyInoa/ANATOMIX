package cl.anatomix.controller;

import cl.anatomix.dto.LoginIn;
import cl.anatomix.dto.RegistroIn;
import cl.anatomix.dto.SesionOut;
import cl.anatomix.security.UsuarioDeAcceso;
import cl.anatomix.service.IdentidadService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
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

/**
 * Controlador REST del módulo de identidad y autenticación basado en sesión HTTP y CSRF.
 *
 * <p>Gestiona bajo {@code /api/auth} la emisión del token CSRF, el registro público con capacidad
 * inicial {@code ESTUDIANTE}, el inicio de sesión con rotación de identificador de sesión, la
 * consulta de sesión vigente y el cierre de sesión con expiración de la cookie {@code JSESSIONID}.
 */
@Tag(name = "Autenticación y perfil")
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

    /**
     * Respuesta del registro público con el identificador de la cuenta creada.
     *
     * @param usuarioId identificador único asignado al nuevo usuario.
     */
    public record RegistroOut(UUID usuarioId) {}

    /**
     * Respuesta de autenticación exitosa con capacidades vigentes y destino de navegación inicial.
     *
     * @param usuarioId identificador del usuario autenticado.
     * @param nombre nombre visible de la cuenta.
     * @param capacidades roles vigentes asignados al usuario.
     * @param destino ruta interna de navegación sugerida tras el inicio de sesión.
     */
    public record LoginOut(UUID usuarioId, String nombre, Set<String> capacidades, String destino) {}

    /**
     * Descriptor del token CSRF vigente; enmascara el valor en {@link #toString()}.
     *
     * @param headerName nombre de la cabecera HTTP esperada para el token CSRF.
     * @param token valor vigente del token CSRF de sesión.
     */
    public record CsrfOut(String headerName, String token) {
        @Override
        public String toString() {
            return "CsrfOut[token privado]";
        }
    }

    /**
     * Devuelve el nombre de cabecera y valor del token CSRF asociado a la sesión actual.
     *
     * @param token token CSRF resuelto por Spring Security para la petición.
     * @return descriptor del token CSRF listo para enviar en operaciones mutables.
     */
    @Operation(summary = "Obtener token CSRF vigente",
            description = "Endpoint público que inicializa o reutiliza la sesión HTTP y entrega el nombre de cabecera y valor del token CSRF requerido para operaciones mutables.")
    @ApiResponse(responseCode = "200", description = "Descriptor de cabecera y token CSRF vigente")
    @GetMapping("/csrf")
    public CsrfOut csrf(@Parameter(hidden = true) CsrfToken token) {
        return new CsrfOut(token.getHeaderName(), token.getToken());
    }

    /**
     * Registra una nueva cuenta estudiantil pública sin conceder roles docentes ni administrativos.
     *
     * @param registro datos validados de registro (nombre, correo y contraseña).
     * @return respuesta HTTP 201 con el identificador del usuario creado.
     */
    @Operation(summary = "Registrar una nueva cuenta estudiantil",
            description = "Endpoint público con verificación CSRF. Crea siempre capacidad ESTUDIANTE y rechaza campos desconocidos o privilegios en la entrada.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Cuenta estudiantil creada; requiere iniciar sesión por separado"),
            @ApiResponse(responseCode = "400", description = "Datos inválidos o campos no admitidos"),
            @ApiResponse(responseCode = "403", description = "Token CSRF ausente o inválido"),
            @ApiResponse(responseCode = "409", description = "El correo normalizado ya se encuentra registrado")
    })
    @PostMapping("/registro")
    @ResponseStatus(HttpStatus.CREATED)
    public RegistroOut registrar(@Valid @RequestBody RegistroIn registro) {
        return new RegistroOut(identidades.registrar(registro.nombre(), registro.email(), registro.password()));
    }

    /**
     * Autentica al usuario, rota el identificador de sesión, configura su tiempo de inactividad
     * y persiste el contexto de seguridad.
     *
     * <p>La ruta de retorno se entrega una sola vez en la respuesta; el servidor conserva
     * únicamente la identidad y época de sesión, sin conceder permisos adicionales según el acceso.
     *
     * @param login credenciales validadas y ruta interna opcional de retorno.
     * @param request petición HTTP actual para rotar la sesión y guardar el contexto.
     * @param response respuesta HTTP para invalidar el token CSRF previo y emitir la sesión.
     * @return identidad autenticada, capacidades vigentes y destino inicial de navegación.
     */
    @Operation(summary = "Iniciar sesión con credenciales",
            description = "Autentica correo y contraseña con BCrypt, rota JSESSIONID e invalida el token CSRF previo. Requiere renovar CSRF tras el login.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Sesión autenticada con capacidades vigentes y destino interno"),
            @ApiResponse(responseCode = "400", description = "Credenciales malformadas o ruta de retorno no permitida"),
            @ApiResponse(responseCode = "401", description = "Credenciales inválidas o cuenta bloqueada"),
            @ApiResponse(responseCode = "403", description = "Token CSRF ausente o inválido")
    })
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

    /**
     * Devuelve los datos de la sesión autenticada vigente sincronizada por {@code ActualizarSesionFilter}.
     *
     * @param sesion principal autenticado resuelto desde el contexto de seguridad.
     * @return datos vigentes de identidad y capacidades del usuario.
     */
    @Operation(summary = "Consultar la sesión autenticada vigente",
            description = "Requiere sesión activa revalidada contra PostgreSQL por ActualizarSesionFilter.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Identidad y capacidades vigentes del usuario"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa o sesión invalidada")
    })
    @GetMapping("/me")
    public SesionOut consultarSesion(@Parameter(hidden = true) @AuthenticationPrincipal SesionOut sesion) {
        return sesion;
    }

    /**
     * Cierra la sesión HTTP actual, limpia el contexto de seguridad y expira la cookie {@code JSESSIONID}.
     *
     * @param autenticacion autenticación activa del usuario.
     * @param request petición HTTP actual.
     * @param response respuesta HTTP donde se añade la cookie expirada.
     */
    @Operation(summary = "Cerrar la sesión HTTP actual",
            description = "Invalida la sesión en servidor y expira la cookie HttpOnly JSESSIONID. Requiere sesión y CSRF vigente.")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Sesión cerrada y cookie expirada"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Token CSRF ausente o inválido")
    })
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
