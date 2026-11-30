package cl.anatomix.security;

import cl.anatomix.dto.CuentaAcceso;
import cl.anatomix.dto.SesionOut;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;

/** DaoAuthenticationProvider usa esta copia efímera y borra sus credenciales tras autenticarse. */
public final class UsuarioDeAcceso extends User {
    private final SesionOut sesion;
    private final long epocaSesion;

    UsuarioDeAcceso(CuentaAcceso cuenta) {
        super(cuenta.id().toString(), cuenta.passwordHash(), cuenta.activa(), true, true, true,
                autoridades(SesionOut.desde(cuenta)));
        sesion = SesionOut.desde(cuenta);
        epocaSesion = cuenta.epocaSesion();
    }

    public SesionOut sesion() {
        return sesion;
    }

    public long epocaSesion() {
        return epocaSesion;
    }

    public static UsernamePasswordAuthenticationToken autenticacion(SesionOut sesion) {
        return autenticacion(sesion, 0L);
    }

    /** La época viaja en los detalles de la sesión; el filtro la compara con la vigente en cada petición. */
    public static UsernamePasswordAuthenticationToken autenticacion(SesionOut sesion, long epocaSesion) {
        var token = UsernamePasswordAuthenticationToken.authenticated(sesion, null, autoridades(sesion));
        token.setDetails(epocaSesion);
        return token;
    }

    private static List<SimpleGrantedAuthority> autoridades(SesionOut sesion) {
        return sesion.capacidades().stream().map(SimpleGrantedAuthority::new).toList();
    }
}
