package cl.anatomix.security;

import java.time.Clock;
import java.time.Duration;
import java.util.OptionalLong;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/** Limitador en memoria contra intentos repetidos de adivinar códigos de invitación (por instancia JVM), sin registrar el código ingresado. */
@Component
public class LimitadorIntentosInvitacion {
    private static final int MAX_USUARIOS_DEFECTO = 10_000;
    private static final String MENSAJE_LIMITE =
            "Has realizado demasiados intentos con códigos inválidos. Espera unos minutos antes de volver a intentarlo.";

    private final LimitadorVentanaDeslizante limitador;

    @Autowired
    public LimitadorIntentosInvitacion(
            @Value("${anatomix.invitacion.max-intentos-fallidos:10}") int maxIntentosFallidos,
            @Value("${anatomix.invitacion.ventana-minutos:10}") long ventanaMinutos) {
        this(maxIntentosFallidos, Duration.ofMinutes(Math.max(1, ventanaMinutos)), MAX_USUARIOS_DEFECTO,
                Clock.systemUTC());
    }

    public LimitadorIntentosInvitacion(int maxIntentosFallidos, Duration ventana, int maxUsuarios, Clock reloj) {
        this.limitador = new LimitadorVentanaDeslizante(
                Math.max(3, maxIntentosFallidos), ventana, maxUsuarios, reloj);
    }

    /** Reserva atómicamente un intento antes de validar; si es válido, liberar con {@link #liberarIntentoExitoso(UUID, long)}. */
    public long adquirirIntento(UUID usuarioId) {
        OptionalLong marca = limitador.intentarReservar(usuarioId);
        if (marca.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, MENSAJE_LIMITE);
        }
        return marca.getAsLong();
    }

    public void liberarIntentoExitoso(UUID usuarioId, long marcaMs) {
        limitador.liberarReserva(usuarioId, marcaMs);
    }

    public void verificarPermitido(UUID usuarioId) {
        if (limitador.estaBloqueado(usuarioId)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, MENSAJE_LIMITE);
        }
    }

    public void registrarFallo(UUID usuarioId) {
        limitador.registrar(usuarioId);
    }

    public int limpiarInactivos() {
        return limitador.limpiarInactivos();
    }

    public int entradasActivas() {
        return limitador.entradasActivas();
    }
}
