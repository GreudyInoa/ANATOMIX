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

/**
 * Protección ligera en memoria contra intentos repetidos de adivinar códigos de invitación.
 *
 * <p>Delega el control por ventana deslizante en {@link LimitadorVentanaDeslizante} para garantizar
 * atomicidad ante accesos concurrentes (mediante reserva previa con liberación en éxito),
 * expulsión automática de usuarios inactivos y memoria acotada sin expulsar ventanas activas ni
 * registrar jamás el código ingresado. En despliegues multi-instancia el límite opera por instancia JVM.
 */
@Component
public class LimitadorIntentosInvitacion {
    private static final int MAX_USUARIOS_DEFECTO = 10_000;
    private static final String MENSAJE_LIMITE =
            "Has realizado demasiados intentos con códigos inválidos. Espera unos minutos antes de volver a intentarlo.";

    private final LimitadorVentanaDeslizante limitador;

    /**
     * Construye el limitador de intentos fallidos con los parámetros de configuración de Spring.
     *
     * @param maxIntentosFallidos máximo de intentos fallidos permitidos por ventana (mínimo 3).
     * @param ventanaMinutos duración de la ventana deslizante en minutos (mínimo 1).
     */
    @Autowired
    public LimitadorIntentosInvitacion(
            @Value("${anatomix.invitacion.max-intentos-fallidos:10}") int maxIntentosFallidos,
            @Value("${anatomix.invitacion.ventana-minutos:10}") long ventanaMinutos) {
        this(maxIntentosFallidos, Duration.ofMinutes(Math.max(1, ventanaMinutos)), MAX_USUARIOS_DEFECTO,
                Clock.systemUTC());
    }

    /**
     * Construye el limitador con reloj y capacidad explícitos para pruebas deterministas.
     *
     * @param maxIntentosFallidos máximo de intentos fallidos permitidos por ventana (mínimo 3).
     * @param ventana duración de la ventana deslizante.
     * @param maxUsuarios tope máximo de usuarios retenidos simultáneamente en memoria.
     * @param reloj fuente de tiempo para evaluar expiraciones.
     */
    public LimitadorIntentosInvitacion(int maxIntentosFallidos, Duration ventana, int maxUsuarios, Clock reloj) {
        this.limitador = new LimitadorVentanaDeslizante(
                Math.max(3, maxIntentosFallidos), ventana, maxUsuarios, reloj);
    }

    /**
     * Reserva atómicamente un intento antes de consultar la invitación para impedir elusión por
     * ráfagas concurrentes. Si la validación resulta exitosa, debe llamarse a
     * {@link #liberarIntentoExitoso(UUID, long)}.
     *
     * @param usuarioId identificador del usuario autenticado.
     * @return marca temporal reservada para su eventual liberación tras éxito.
     * @throws ResponseStatusException con estado HTTP 429 si excedió el límite vigente.
     */
    public long adquirirIntento(UUID usuarioId) {
        OptionalLong marca = limitador.intentarReservar(usuarioId);
        if (marca.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, MENSAJE_LIMITE);
        }
        return marca.getAsLong();
    }

    /**
     * Libera un intento previamente reservado cuando el código de invitación resultó válido.
     *
     * @param usuarioId identificador del usuario autenticado.
     * @param marcaMs marca temporal devuelta por {@link #adquirirIntento(UUID)}.
     */
    public void liberarIntentoExitoso(UUID usuarioId, long marcaMs) {
        limitador.liberarReserva(usuarioId, marcaMs);
    }

    /**
     * Comprueba si el usuario puede intentar consultar o canjear una invitación.
     *
     * @param usuarioId identificador del usuario autenticado.
     * @throws ResponseStatusException con estado HTTP 429 si excedió el límite de fallos vigente.
     */
    public void verificarPermitido(UUID usuarioId) {
        if (limitador.estaBloqueado(usuarioId)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, MENSAJE_LIMITE);
        }
    }

    /**
     * Registra un intento fallido con código inválido, revocado o no disponible.
     *
     * @param usuarioId identificador del usuario autenticado.
     */
    public void registrarFallo(UUID usuarioId) {
        limitador.registrar(usuarioId);
    }

    /**
     * Expulsa entradas vencidas de usuarios inactivos.
     *
     * @return cantidad de entradas eliminadas de memoria.
     */
    public int limpiarInactivos() {
        return limitador.limpiarInactivos();
    }

    /**
     * Devuelve la cantidad de usuarios actualmente retenidos en memoria.
     *
     * @return tamaño actual de la tabla de seguimiento.
     */
    public int entradasActivas() {
        return limitador.entradasActivas();
    }
}
