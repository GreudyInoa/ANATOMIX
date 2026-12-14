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

/** Limitador de frecuencia en memoria con ventana deslizante por usuario, atómico vía {@link ConcurrentHashMap#compute} y fail-closed ante saturación (alcance por JVM). */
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

    public boolean intentarConsumir(UUID usuarioId) {
        return intentarReservar(usuarioId).isPresent();
    }

    /** Reserva atómicamente un cupo y devuelve su marca temporal para poder liberarlo con {@link #liberarReserva(UUID, long)}. */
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

    public void liberarReserva(UUID usuarioId, long marcaMs) {
        Objects.requireNonNull(usuarioId, "usuarioId");
        long ahoraMs = reloj.millis();
        ventanas.computeIfPresent(usuarioId, (clave, cola) -> {
            depurar(cola, ahoraMs);
            cola.removeLastOccurrence(marcaMs);
            return cola.isEmpty() ? null : cola;
        });
    }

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

    public int limpiarInactivos() {
        return depurarExpirados(reloj.millis());
    }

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
