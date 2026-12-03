package cl.anatomix.security;

import java.time.Clock;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Objects;
import java.util.OptionalLong;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Limitador de frecuencia en memoria con ventana deslizante por usuario, acotado en tamaño y
 * seguro ante concurrencia.
 *
 * <p>Todas las operaciones por usuario se ejecutan atómicamente dentro de
 * {@link ConcurrentHashMap#compute} / {@link ConcurrentHashMap#computeIfPresent}, eliminando
 * condiciones de carrera entre depuración, comprobación y registro. Cuando se alcanza la cota
 * máxima ({@code maxUsuarios}) expulsa únicamente entradas ya expiradas y aplica cierre seguro
 * (fail-closed) para claves nuevas sin expulsar nunca ventanas todavía activas.
 *
 * <p>Limitación conocida: al residir en la memoria de cada JVM, en despliegues horizontales con
 * múltiples instancias el límite se aplica por instancia y no de forma global compartida.
 */
public final class LimitadorVentanaDeslizante {
    private static final int INTERVALO_BARRIDO_DEFECTO = 256;

    private final int maxEventos;
    private final long ventanaMs;
    private final int maxUsuarios;
    private final int intervaloBarrido;
    private final Clock reloj;
    private final ConcurrentHashMap<UUID, Deque<Long>> ventanas = new ConcurrentHashMap<>();
    private final AtomicLong operaciones = new AtomicLong();
    private final Object bloqueoAltaUsuario = new Object();

    /**
     * Crea un limitador de ventana deslizante con los parámetros indicados.
     *
     * @param maxEventos cantidad máxima de eventos admitidos dentro de la ventana por usuario.
     * @param ventana duración de la ventana deslizante.
     * @param maxUsuarios número máximo de usuarios rastreados simultáneamente en memoria.
     * @param reloj fuente de tiempo utilizada para evaluar expiraciones.
     */
    public LimitadorVentanaDeslizante(int maxEventos, Duration ventana, int maxUsuarios, Clock reloj) {
        if (maxEventos < 1) {
            throw new IllegalArgumentException("maxEventos debe ser positivo.");
        }
        if (ventana == null || ventana.isZero() || ventana.isNegative()) {
            throw new IllegalArgumentException("La ventana debe ser positiva.");
        }
        if (maxUsuarios < 1) {
            throw new IllegalArgumentException("maxUsuarios debe ser positivo.");
        }
        this.maxEventos = maxEventos;
        this.ventanaMs = ventana.toMillis();
        this.maxUsuarios = maxUsuarios;
        this.intervaloBarrido = Math.max(1, Math.min(INTERVALO_BARRIDO_DEFECTO, maxUsuarios));
        this.reloj = Objects.requireNonNull(reloj, "reloj");
    }

    /**
     * Evalúa y consume atómicamente una unidad del cupo del usuario en la ventana actual.
     *
     * @param usuarioId identificador del usuario.
     * @return {@code true} si el evento fue admitido y registrado; {@code false} si excede el límite o la capacidad activa.
     */
    public boolean intentarConsumir(UUID usuarioId) {
        return intentarReservar(usuarioId).isPresent();
    }

    /**
     * Reserva atómicamente una unidad del cupo del usuario devolviendo la marca temporal registrada
     * para permitir su liberación posterior cuando la operación resulta válida.
     *
     * @param usuarioId identificador del usuario.
     * @return marca temporal reservada o vacío si excedió el límite o se saturó la cota de usuarios activos.
     */
    public OptionalLong intentarReservar(UUID usuarioId) {
        Objects.requireNonNull(usuarioId, "usuarioId");
        long ahoraMs = reloj.millis();
        barridoPeriodico(ahoraMs);

        if (ventanas.containsKey(usuarioId)) {
            OptionalLong existente = consumirEnEntradaExistente(usuarioId, ahoraMs);
            if (existente != null) {
                return existente;
            }
        }

        synchronized (bloqueoAltaUsuario) {
            if (ventanas.containsKey(usuarioId)) {
                OptionalLong existente = consumirEnEntradaExistente(usuarioId, ahoraMs);
                if (existente != null) {
                    return existente;
                }
            }
            if (ventanas.size() >= maxUsuarios) {
                depurarExpirados(ahoraMs);
                if (ventanas.size() >= maxUsuarios) {
                    return OptionalLong.empty();
                }
            }
            boolean[] admitido = new boolean[] { false };
            ventanas.compute(usuarioId, (clave, marcas) -> {
                Deque<Long> cola = marcas != null ? marcas : new ArrayDeque<>(Math.min(maxEventos, 16));
                depurar(cola, ahoraMs);
                if (cola.size() >= maxEventos) {
                    admitido[0] = false;
                    return cola;
                }
                cola.addLast(ahoraMs);
                admitido[0] = true;
                return cola;
            });
            return admitido[0] ? OptionalLong.of(ahoraMs) : OptionalLong.empty();
        }
    }

    /**
     * Libera una marca temporal previamente reservada por {@link #intentarReservar(UUID)},
     * eliminando la entrada de memoria si no quedan registros activos para el usuario.
     *
     * @param usuarioId identificador del usuario.
     * @param marcaMs marca temporal exacta devuelta por la reserva.
     */
    public void liberarReserva(UUID usuarioId, long marcaMs) {
        Objects.requireNonNull(usuarioId, "usuarioId");
        long ahoraMs = reloj.millis();
        ventanas.computeIfPresent(usuarioId, (clave, cola) -> {
            depurar(cola, ahoraMs);
            cola.removeLastOccurrence(marcaMs);
            return cola.isEmpty() ? null : cola;
        });
    }

    /**
     * Comprueba si el usuario alcanzó el límite vigente sin registrar un nuevo evento, expulsando
     * automáticamente su entrada si todas sus marcas expiraron. Aplica cierre seguro si la tabla
     * está llena exclusivamente con ventanas activas de otros usuarios.
     *
     * @param usuarioId identificador del usuario.
     * @return {@code true} si el usuario se encuentra bloqueado temporalmente; {@code false} en caso contrario.
     */
    public boolean estaBloqueado(UUID usuarioId) {
        Objects.requireNonNull(usuarioId, "usuarioId");
        long ahoraMs = reloj.millis();
        boolean[] encontrado = new boolean[] { false };
        boolean[] bloqueado = new boolean[] { false };
        ventanas.computeIfPresent(usuarioId, (clave, cola) -> {
            encontrado[0] = true;
            depurar(cola, ahoraMs);
            if (cola.isEmpty()) {
                return null;
            }
            bloqueado[0] = cola.size() >= maxEventos;
            return cola;
        });
        if (encontrado[0]) {
            return bloqueado[0];
        }
        if (ventanas.size() >= maxUsuarios) {
            depurarExpirados(ahoraMs);
            return ventanas.size() >= maxUsuarios;
        }
        return false;
    }

    /**
     * Registra un evento (por ejemplo, un intento fallido) para el usuario dentro de la ventana
     * actual sin superar {@code maxUsuarios} ni expulsar ventanas activas ajenas.
     *
     * @param usuarioId identificador del usuario.
     */
    public void registrar(UUID usuarioId) {
        Objects.requireNonNull(usuarioId, "usuarioId");
        long ahoraMs = reloj.millis();
        barridoPeriodico(ahoraMs);

        if (registrarEnEntradaExistente(usuarioId, ahoraMs)) {
            return;
        }

        synchronized (bloqueoAltaUsuario) {
            if (registrarEnEntradaExistente(usuarioId, ahoraMs)) {
                return;
            }
            if (ventanas.size() >= maxUsuarios) {
                depurarExpirados(ahoraMs);
                if (ventanas.size() >= maxUsuarios) {
                    return;
                }
            }
            ventanas.compute(usuarioId, (clave, marcas) -> {
                Deque<Long> cola = marcas != null ? marcas : new ArrayDeque<>(Math.min(maxEventos, 16));
                depurar(cola, ahoraMs);
                if (cola.size() >= maxEventos) {
                    cola.pollFirst();
                }
                cola.addLast(ahoraMs);
                return cola;
            });
        }
    }

    /**
     * Expulsa de forma explícita todas las entradas cuyas marcas ya expiraron respecto al reloj actual.
     *
     * @return cantidad de entradas de usuario eliminadas de memoria.
     */
    public int limpiarInactivos() {
        return depurarExpirados(reloj.millis());
    }

    /**
     * Devuelve la cantidad actual de usuarios retenidos en memoria.
     *
     * @return número de entradas activas en el mapa interno.
     */
    public int entradasActivas() {
        return ventanas.size();
    }

    private OptionalLong consumirEnEntradaExistente(UUID usuarioId, long ahoraMs) {
        boolean[] encontrado = new boolean[] { false };
        boolean[] admitido = new boolean[] { false };
        ventanas.computeIfPresent(usuarioId, (clave, cola) -> {
            encontrado[0] = true;
            depurar(cola, ahoraMs);
            if (cola.size() >= maxEventos) {
                admitido[0] = false;
                return cola;
            }
            cola.addLast(ahoraMs);
            admitido[0] = true;
            return cola;
        });
        if (!encontrado[0]) {
            return null;
        }
        return admitido[0] ? OptionalLong.of(ahoraMs) : OptionalLong.empty();
    }

    private boolean registrarEnEntradaExistente(UUID usuarioId, long ahoraMs) {
        boolean[] encontrado = new boolean[] { false };
        ventanas.computeIfPresent(usuarioId, (clave, cola) -> {
            encontrado[0] = true;
            depurar(cola, ahoraMs);
            if (cola.size() >= maxEventos) {
                cola.pollFirst();
            }
            cola.addLast(ahoraMs);
            return cola;
        });
        return encontrado[0];
    }

    private void barridoPeriodico(long ahoraMs) {
        long conteo = operaciones.incrementAndGet();
        if (conteo % intervaloBarrido == 0) {
            depurarExpirados(ahoraMs);
        }
    }

    private int depurarExpirados(long ahoraMs) {
        int[] eliminados = new int[] { 0 };
        for (UUID clave : ventanas.keySet()) {
            ventanas.computeIfPresent(clave, (k, cola) -> {
                depurar(cola, ahoraMs);
                if (cola.isEmpty()) {
                    eliminados[0]++;
                    return null;
                }
                return cola;
            });
        }
        return eliminados[0];
    }

    private void depurar(Deque<Long> cola, long ahoraMs) {
        while (!cola.isEmpty() && ahoraMs - cola.peekFirst() >= ventanaMs) {
            cola.pollFirst();
        }
    }
}
