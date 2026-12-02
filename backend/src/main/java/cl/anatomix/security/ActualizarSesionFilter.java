package cl.anatomix.security;

import cl.anatomix.dto.CuentaAcceso;
import cl.anatomix.dto.SesionOut;
import cl.anatomix.service.IdentidadService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Filtro servlet ejecutado una vez por petición tras restaurar el contexto de seguridad para
 * sincronizar el estado, roles vigentes y época de sesión ({@code epocaSesion}) desde PostgreSQL.
 *
 * <p>Crea un nuevo {@code SecurityContext} inmutable por solicitud para evitar estados mutables
 * compartidos. Si la cuenta dejó de estar activa o su {@code epocaSesion} cambió (por ejemplo,
 * tras una recuperación administrativa de contraseña), cierra la sesión de inmediato mediante
 * {@link SecurityContextLogoutHandler}.
 */
final class ActualizarSesionFilter extends OncePerRequestFilter {
    private final IdentidadService identidades;
    private final SecurityContextLogoutHandler logout;

    ActualizarSesionFilter(IdentidadService identidades, SecurityContextLogoutHandler logout) {
        this.identidades = identidades;
        this.logout = logout;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        var anterior = SecurityContextHolder.getContext().getAuthentication();
        if (anterior != null && anterior.getPrincipal() instanceof SesionOut sesion) {
            long epoca = anterior.getDetails() instanceof Long e ? e : 0L;
            var vigente = identidades.buscarPorId(sesion.usuarioId()).filter(CuentaAcceso::activa)
                    .filter(cuenta -> cuenta.epocaSesion() == epoca);
            if (vigente.isPresent()) {
                var contexto = SecurityContextHolder.createEmptyContext();
                contexto.setAuthentication(UsuarioDeAcceso.autenticacion(SesionOut.desde(vigente.get()), epoca));
                SecurityContextHolder.setContext(contexto);
            } else {
                logout.logout(request, response, anterior);
            }
        }
        chain.doFilter(request, response);
    }
}
