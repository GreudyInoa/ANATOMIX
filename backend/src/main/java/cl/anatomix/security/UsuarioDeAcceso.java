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

    UsuarioDeAcceso(CuentaAcceso cuenta) {
        super(cuenta.id().toString(), cuenta.passwordHash(), cuenta.activa(), true, true, true,
                autoridades(SesionOut.desde(cuenta)));
        sesion = SesionOut.desde(cuenta);
    }

    public SesionOut sesion() {
        return sesion;
    }

    public static UsernamePasswordAuthenticationToken autenticacion(SesionOut sesion) {
        return UsernamePasswordAuthenticationToken.authenticated(sesion, null, autoridades(sesion));
    }

    private static List<SimpleGrantedAuthority> autoridades(SesionOut sesion) {
        return sesion.capacidades().stream().map(SimpleGrantedAuthority::new).toList();
    }
}
