package cl.anatomix.security;

import cl.anatomix.exception.Problemas;
import cl.anatomix.service.IdentidadService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestHandler;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.security.web.csrf.XorCsrfTokenRequestAttributeHandler;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.servlet.handler.HandlerMappingIntrospector;

/**
 * Configuración central de Spring Security para la API HTTP de ANATOMIX.
 *
 * <p>Implementa autenticación basada en sesión HTTP con cookie ({@code HttpSessionSecurityContextRepository}
 * sin reescritura de URL), protección CSRF exigida estrictamente por cabecera ({@code X-CSRF-TOKEN}),
 * CORS restringido al origen configurado en {@code anatomix.origen}, sincronización de sesión por
 * petición mediante {@link ActualizarSesionFilter}, respuestas de error en formato RFC 7807
 * ({@code application/problem+json}) y política de cierre por defecto ({@code anyRequest().denyAll()}).
 *
 * <p>Separa rutas públicas ({@code /api/estado}, {@code /api/auth/csrf}, {@code /api/auth/registro},
 * {@code /api/auth/login}), autenticadas generales, docentes ({@code /api/docente/**} con autoridad
 * {@code DOCENTE}) y administrativas ({@code /api/admin/**}, {@code /v3/api-docs/**} y
 * {@code /swagger-ui/**} con autoridad {@code ADMIN}).
 */
@Configuration(proxyBeanMethods = false)
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
public class SeguridadHttp {
    @Bean
    UserDetailsService usuariosDeAcceso(IdentidadService identidades) {
        return email -> identidades.buscarPorCorreo(email).map(UsuarioDeAcceso::new)
                .orElseThrow(() -> new UsernameNotFoundException("Credenciales inválidas."));
    }

    @Bean
    AuthenticationManager autenticador(UserDetailsService usuarios, PasswordEncoder codificador) {
        var proveedor = new DaoAuthenticationProvider(usuarios);
        proveedor.setPasswordEncoder(codificador);
        return new ProviderManager(proveedor);
    }

    @Bean
    SecurityContextRepository contextos() {
        var repositorio = new HttpSessionSecurityContextRepository();
        repositorio.setDisableUrlRewriting(true);
        return repositorio;
    }

    @Bean
    SecurityContextLogoutHandler cierreSesion(SecurityContextRepository contextos) {
        var cierre = new SecurityContextLogoutHandler();
        cierre.setSecurityContextRepository(contextos);
        return cierre;
    }

    @Bean
    CsrfTokenRepository tokensCsrf() {
        return new HttpSessionCsrfTokenRepository();
    }

    @Bean
    SecurityFilterChain seguridadApi(HttpSecurity http, IdentidadService identidades,
            SecurityContextRepository contextos, SecurityContextLogoutHandler cierre,
            CsrfTokenRepository tokens, ObjectMapper json, HandlerMappingIntrospector mvc,
            @Value("${anatomix.origen:http://localhost:5173}") String origen) throws Exception {
        var cors = new CorsConfiguration();
        cors.setAllowedOrigins(List.of(origen));
        cors.setAllowedMethods(List.of("GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cors.setAllowedHeaders(List.of("Content-Type", "X-CSRF-TOKEN", "Accept"));
        cors.setAllowCredentials(true);
        var fuentesCors = new UrlBasedCorsConfigurationSource();
        fuentesCors.registerCorsConfiguration("/**", cors);

        http.cors(config -> config.configurationSource(fuentesCors))
                .csrf(config -> config.csrfTokenRepository(tokens).csrfTokenRequestHandler(soloCabecera()))
                .securityContext(config -> config.securityContextRepository(contextos))
                .addFilterAfter(new ActualizarSesionFilter(identidades, cierre), SecurityContextHolderFilter.class)
                .requestCache(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .exceptionHandling(config -> config
                        .authenticationEntryPoint((req, res, ex) -> responder(req, res, json,
                                Problemas.crear(HttpStatus.UNAUTHORIZED)))
                        .accessDeniedHandler((req, res, ex) -> responder(req, res, json, ex instanceof CsrfException
                                ? Problemas.crear(HttpStatus.FORBIDDEN, "CSRF_INVALIDO", "Verificación CSRF fallida",
                                        "Obtén un token CSRF vigente y envíalo en la cabecera.")
                                : Problemas.crear(HttpStatus.FORBIDDEN))))
                .authorizeHttpRequests(reglas -> reglas
                        .requestMatchers(HttpMethod.GET, "/api/estado", "/api/auth/csrf").permitAll()
                        .requestMatchers(HttpMethod.HEAD, "/api/estado").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth/registro", "/api/auth/login").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/auth/me", "/api/me", "/api/me/solicitud-docente",
                                "/api/me/inscripciones", "/api/me/cursos/{cursoId}",
                                "/api/me/cursos/{cursoId}/fichas", "/api/me/cursos/{cursoId}/fichas/{fichaId}",
                                "/api/me/cursos/{cursoId}/recursos/{recursoId}/archivo", "/api/invitaciones/{codigo}")
                                .authenticated()
                        .requestMatchers("/api/me/apuntes", "/api/me/apuntes/**").authenticated()
                        .requestMatchers("/api/me/cursos/{cursoId}/practica/**", "/api/me/cursos/{cursoId}/practicas/**",
                                "/api/me/cursos/{cursoId}/examen/**",
                                "/api/me/cursos/{cursoId}/ampliaciones", "/api/me/cursos/{cursoId}/ampliaciones/**")
                                .authenticated()
                        .requestMatchers(HttpMethod.PUT, "/api/me").authenticated()
                        .requestMatchers(HttpMethod.PATCH, "/api/me/password").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/auth/logout", "/api/solicitudes-docente",
                                "/api/me/inscripciones", "/api/exploracion/eventos").authenticated()
                        .requestMatchers("/v3/api-docs", "/v3/api-docs/**", "/v3/api-docs.yaml",
                                "/swagger-ui.html", "/swagger-ui/**").hasAuthority("ADMIN")
                        .requestMatchers("/api/admin/**").hasAuthority("ADMIN")
                        .requestMatchers("/api/docente/**").hasAuthority("DOCENTE")
                        .requestMatchers("/api/actividades/**", "/api/evaluaciones/**").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/videos/publicados").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/videos/{id}/archivo").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/videos/{id}/miniatura").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/anatomia/modelos/{modeloId}/educacion").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/modelos/ojo/manifest", "/api/modelos/ojo/archivo").authenticated()
                        .requestMatchers(sinControlador(mvc)).permitAll()
                        .anyRequest().denyAll());
        return http.build();
    }

    private static CsrfTokenRequestHandler soloCabecera() {
        var xor = new XorCsrfTokenRequestAttributeHandler();
        return new CsrfTokenRequestHandler() {
            @Override
            public void handle(HttpServletRequest request, HttpServletResponse response,
                    java.util.function.Supplier<CsrfToken> token) {
                xor.handle(request, response, token);
            }

            @Override
            public String resolveCsrfTokenValue(HttpServletRequest request, CsrfToken token) {
                return request.getHeader(token.getHeaderName()) == null ? null : xor.resolveCsrfTokenValue(request, token);
            }
        };
    }

    /** Delega 404 y 405 en MVC solo si ninguna ruta puede atender la petición. */
    private static RequestMatcher sinControlador(HandlerMappingIntrospector mvc) {
        return request -> {
            try {
                return mvc.getMatchableHandlerMapping(request) == null;
            } catch (HttpRequestMethodNotSupportedException ex) {
                return true;
            } catch (Exception ex) {
                return false;
            }
        };
    }

    private static void responder(HttpServletRequest request, HttpServletResponse response,
            ObjectMapper json, ProblemDetail problema) throws IOException {
        problema.setInstance(URI.create(request.getRequestURI()));
        response.setStatus(problema.getStatus());
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        json.writeValue(response.getOutputStream(), problema);
    }
}
