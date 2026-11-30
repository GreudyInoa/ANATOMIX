package cl.anatomix.security;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * Protección ligera en memoria contra intentos repetidos de adivinar códigos de invitación.
 * Limita intentos fallidos por usuario dentro de una ventana deslizante sin infraestructura externa
 * y sin registrar jamás el código ingresado.
 */
@Component
public class LimitadorIntentosInvitacion {
    private static final int UMBRAL_LIMPIEZA = 512;

    private final int maxIntentosFallidos;
    private final Duration ventana;
    private final ConcurrentHashMap<UUID, Deque<Instant>> fallosPorUsuario = new ConcurrentHashMap<>();

    public LimitadorIntentosInvitacion(
            @Value("${anatomix.invitacion.max-intentos-fallidos:10}") int maxIntentosFallidos,
            @Value("${anatomix.invitacion.ventana-minutos:10}") long ventanaMinutos) {
        this.maxIntentosFallidos = Math.max(3, maxIntentosFallidos);
        this.ventana = Duration.ofMinutes(Math.max(1, ventanaMinutos));
    }

    /** Comprueba si el usuario puede intentar consultar o canjear una invitación. */
    public void verificarPermitido(UUID usuarioId) {
        Deque<Instant> registros = fallosPorUsuario.get(usuarioId);
        if (registros == null) return;
        Instant corte = Instant.now().minus(ventana);
        synchronized (registros) {
            depurar(registros, corte);
            if (registros.size() >= maxIntentosFallidos) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                        "Has realizado demasiados intentos con códigos inválidos. Espera unos minutos antes de volver a intentarlo.");
            }
        }
    }

    /** Registra un intento fallido con código inválido, revocado o no disponible. */
    public void registrarFallo(UUID usuarioId) {
        Instant ahora = Instant.now();
        Instant corte = ahora.minus(ventana);
        if (fallosPorUsuario.size() > UMBRAL_LIMPIEZA) {
            limpiarExpirados(corte);
        }
        Deque<Instant> registros = fallosPorUsuario.computeIfAbsent(usuarioId, k -> new ArrayDeque<>());
        synchronized (registros) {
            depurar(registros, corte);
            registros.addLast(ahora);
        }
    }

    private void depurar(Deque<Instant> registros, Instant corte) {
        while (!registros.isEmpty() && registros.peekFirst().isBefore(corte)) {
            registros.pollFirst();
        }
    }

    private void limpiarExpirados(Instant corte) {
        fallosPorUsuario.forEach((clave, cola) -> {
            synchronized (cola) {
                depurar(cola, corte);
                if (cola.isEmpty()) {
                    fallosPorUsuario.remove(clave, cola);
                }
            }
        });
    }
}
