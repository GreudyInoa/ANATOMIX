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

/** Relee estado y capacidades antes de autorizar. Evita compartir un contexto mutable entre peticiones. */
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
