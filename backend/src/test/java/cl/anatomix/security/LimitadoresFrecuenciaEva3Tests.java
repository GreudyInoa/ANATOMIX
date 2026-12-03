package cl.anatomix.security;

import cl.anatomix.dto.EventoExploracionIn;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.InscripcionCursoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.mongo.EventoExploracionRepository;
import cl.anatomix.service.impl.EventoExploracionServiceImpl;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.IndexOperations;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class LimitadoresFrecuenciaEva3Tests {

    private static final class RelojControlado extends Clock {
        private Instant actual;

        RelojControlado(Instant inicio) {
            this.actual = inicio;
        }

        void avanzar(Duration delta) {
            this.actual = this.actual.plus(delta);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return actual;
        }
    }

    @Test
    void ventanaDeslizanteRespetaLimiteAislaUsuariosYExpulsaEntradasExpiradas() {
        var reloj = new RelojControlado(Instant.parse("2026-12-02T12:00:00Z"));
        var limitador = new LimitadorVentanaDeslizante(3, Duration.ofSeconds(10), 100, reloj);
        UUID usuarioA = UUID.randomUUID();
        UUID usuarioB = UUID.randomUUID();

        assertThat(limitador.intentarConsumir(usuarioA)).isTrue();
        assertThat(limitador.intentarConsumir(usuarioA)).isTrue();
        assertThat(limitador.intentarConsumir(usuarioA)).isTrue();
        assertThat(limitador.intentarConsumir(usuarioA)).isFalse();

        assertThat(limitador.intentarConsumir(usuarioB)).isTrue();
        assertThat(limitador.entradasActivas()).isEqualTo(2);

        reloj.avanzar(Duration.ofSeconds(10));
        assertThat(limitador.limpiarInactivos()).isEqualTo(2);
        assertThat(limitador.entradasActivas()).isZero();
        assertThat(limitador.intentarConsumir(usuarioA)).isTrue();
    }

    @Test
    void ventanaDeslizanteAcotaMemoriaSinExpulsarActivosBajoConcurrenciaDeClavesDiferentes() throws Exception {
        var reloj = new RelojControlado(Instant.parse("2026-12-02T12:00:00Z"));
        int tope = 50;
        var limitador = new LimitadorVentanaDeslizante(2, Duration.ofMinutes(5), tope, reloj);

        // Usuario que agota su cuota activa nunca debe ser expulsado por presión de otras claves.
        UUID bloqueado = UUID.randomUUID();
        assertThat(limitador.intentarConsumir(bloqueado)).isTrue();
        assertThat(limitador.intentarConsumir(bloqueado)).isTrue();
        assertThat(limitador.intentarConsumir(bloqueado)).isFalse();

        int hilos = 16;
        int clavesPorHilo = 25;
        ExecutorService pool = Executors.newFixedThreadPool(hilos);
        CountDownLatch inicio = new CountDownLatch(1);
        AtomicInteger admitidosNuevos = new AtomicInteger();
        AtomicInteger rechazadosPorTope = new AtomicInteger();
        List<Future<?>> futuros = new ArrayList<>();

        for (int i = 0; i < hilos; i++) {
            futuros.add(pool.submit(() -> {
                try {
                    inicio.await();
                    for (int j = 0; j < clavesPorHilo; j++) {
                        if (limitador.intentarConsumir(UUID.randomUUID())) {
                            admitidosNuevos.incrementAndGet();
                        } else {
                            rechazadosPorTope.incrementAndGet();
                        }
                        assertThat(limitador.entradasActivas()).isLessThanOrEqualTo(tope);
                    }
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                }
            }));
        }
        inicio.countDown();
        for (Future<?> f : futuros) {
            f.get();
        }
        pool.shutdownNow();

        assertThat(limitador.entradasActivas()).isEqualTo(tope);
        assertThat(admitidosNuevos.get()).isEqualTo(tope - 1);
        assertThat(rechazadosPorTope.get()).isEqualTo(hilos * clavesPorHilo - (tope - 1));
        // La ventana activa del usuario bloqueado sigue intacta (imposible eludir límite por saturación).
        assertThat(limitador.intentarConsumir(bloqueado)).isFalse();

        // Al expirar la ventana, se liberan entradas vencidas y se restablece el cupo.
        reloj.avanzar(Duration.ofMinutes(5));
        assertThat(limitador.intentarConsumir(UUID.randomUUID())).isTrue();
        assertThat(limitador.entradasActivas()).isEqualTo(1);
        assertThat(limitador.intentarConsumir(bloqueado)).isTrue();
    }

    @Test
    void limitadorInvitacionesReservaAtomicaImpideCarreraYLiberaAlValidarExito() throws Exception {
        var reloj = new RelojControlado(Instant.parse("2026-12-02T12:00:00Z"));
        var limitador = new LimitadorIntentosInvitacion(5, Duration.ofMinutes(10), 100, reloj);
        UUID usuarioValido = UUID.randomUUID();
        long marca = limitador.adquirirIntento(usuarioValido);
        limitador.liberarIntentoExitoso(usuarioValido, marca);
        assertThat(limitador.entradasActivas()).isZero();

        UUID atacante = UUID.randomUUID();
        int hilos = 16;
        ExecutorService pool = Executors.newFixedThreadPool(hilos);
        CountDownLatch inicio = new CountDownLatch(1);
        AtomicInteger admitidos = new AtomicInteger();
        AtomicInteger bloqueados429 = new AtomicInteger();
        List<Future<?>> tareas = new ArrayList<>();
        for (int i = 0; i < hilos; i++) {
            tareas.add(pool.submit(() -> {
                try {
                    inicio.await();
                    limitador.adquirirIntento(atacante);
                    admitidos.incrementAndGet();
                } catch (ResponseStatusException ex) {
                    if (ex.getStatusCode().equals(HttpStatus.TOO_MANY_REQUESTS)) {
                        bloqueados429.incrementAndGet();
                    }
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                }
            }));
        }
        inicio.countDown();
        for (Future<?> f : tareas) {
            f.get();
        }
        pool.shutdownNow();

        assertThat(admitidos.get()).isEqualTo(5);
        assertThat(bloqueados429.get()).isEqualTo(hilos - 5);
    }

    @Test
    void ventanaDeslizanteImpideElusionBajoConcurrenciaReal() throws Exception {
        var reloj = new RelojControlado(Instant.parse("2026-12-02T12:00:00Z"));
        int limite = 40;
        var limitador = new LimitadorVentanaDeslizante(limite, Duration.ofSeconds(10), 1_000, reloj);
        UUID usuario = UUID.randomUUID();

        int hilos = 16;
        int intentosPorHilo = 10;
        ExecutorService pool = Executors.newFixedThreadPool(hilos);
        CountDownLatch inicio = new CountDownLatch(1);
        AtomicInteger admitidos = new AtomicInteger();
        AtomicInteger rechazados = new AtomicInteger();
        List<Future<?>> futuros = new ArrayList<>();

        for (int i = 0; i < hilos; i++) {
            futuros.add(pool.submit(() -> {
                try {
                    inicio.await();
                    for (int j = 0; j < intentosPorHilo; j++) {
                        if (limitador.intentarConsumir(usuario)) {
                            admitidos.incrementAndGet();
                        } else {
                            rechazados.incrementAndGet();
                        }
                    }
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                }
            }));
        }

        inicio.countDown();
        for (Future<?> f : futuros) {
            f.get();
        }
        pool.shutdownNow();

        assertThat(admitidos.get()).isEqualTo(limite);
        assertThat(rechazados.get()).isEqualTo(hilos * intentosPorHilo - limite);
    }

    @Test
    void limitadorInvitacionesDevuelve429ExpulsaAlExpirarYResisteLimpiezaConcurrente() throws Exception {
        var reloj = new RelojControlado(Instant.parse("2026-12-02T12:00:00Z"));
        var limitador = new LimitadorIntentosInvitacion(5, Duration.ofMinutes(10), 100, reloj);
        UUID usuarioA = UUID.randomUUID();
        UUID usuarioB = UUID.randomUUID();

        for (int i = 0; i < 5; i++) {
            limitador.verificarPermitido(usuarioA);
            limitador.registrarFallo(usuarioA);
        }

        assertThatThrownBy(() -> limitador.verificarPermitido(usuarioA))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.TOO_MANY_REQUESTS));
        limitador.verificarPermitido(usuarioB);

        reloj.avanzar(Duration.ofMinutes(10));
        limitador.verificarPermitido(usuarioA);
        assertThat(limitador.entradasActivas()).isZero();

        UUID usuarioConcurrente = UUID.randomUUID();
        ExecutorService pool = Executors.newFixedThreadPool(8);
        CountDownLatch inicio = new CountDownLatch(1);
        List<Future<?>> tareas = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            tareas.add(pool.submit(() -> {
                try {
                    inicio.await();
                    limitador.registrarFallo(usuarioConcurrente);
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                }
            }));
        }
        for (int i = 0; i < 3; i++) {
            tareas.add(pool.submit(() -> {
                try {
                    inicio.await();
                    limitador.limpiarInactivos();
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                }
            }));
        }
        inicio.countDown();
        for (Future<?> f : tareas) {
            f.get();
        }
        pool.shutdownNow();

        assertThatThrownBy(() -> limitador.verificarPermitido(usuarioConcurrente))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.TOO_MANY_REQUESTS));
    }

    @Test
    void servicioEventosExploracionAplica429AislaYExpulsaVentanasInactivas() {
        var reloj = new RelojControlado(Instant.parse("2026-12-02T12:00:00Z"));
        EventoExploracionRepository repo = mock(EventoExploracionRepository.class);
        MongoTemplate mongoTemplate = mock(MongoTemplate.class);
        IndexOperations indexOps = mock(IndexOperations.class);
        UnidadAnatomicaRepository unidades = mock(UnidadAnatomicaRepository.class);
        CursoRepository cursos = mock(CursoRepository.class);
        InscripcionCursoRepository inscripciones = mock(InscripcionCursoRepository.class);

        UUID unidadOjoId = UUID.fromString("00000000-0000-0000-0000-000000000001");
        UnidadAnatomica ojo = mock(UnidadAnatomica.class);
        when(ojo.getEstado()).thenReturn("DISPONIBLE");
        when(ojo.getSlug()).thenReturn("ojo-humano");
        when(unidades.findById(unidadOjoId)).thenReturn(Optional.of(ojo));
        when(mongoTemplate.indexOps(any(Class.class))).thenReturn(indexOps);

        var servicio = new EventoExploracionServiceImpl(
                repo, mongoTemplate, unidades, cursos, inscripciones, reloj, 20);

        UUID actorA = UUID.randomUUID();
        UUID actorB = UUID.randomUUID();
        UUID sesionId = UUID.randomUUID();

        for (int i = 0; i < 40; i++) {
            servicio.registrar(actorA, new EventoExploracionIn(
                    UUID.randomUUID(), sesionId, unidadOjoId, "ojo", "1.1.0-review",
                    null, null, "INICIO_EXPLORACION", Map.of()));
        }

        assertThatThrownBy(() -> servicio.registrar(actorA, new EventoExploracionIn(
                UUID.randomUUID(), sesionId, unidadOjoId, "ojo", "1.1.0-review",
                null, null, "INICIO_EXPLORACION", Map.of())))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.TOO_MANY_REQUESTS));

        servicio.registrar(actorB, new EventoExploracionIn(
                UUID.randomUUID(), sesionId, unidadOjoId, "ojo", "1.1.0-review",
                null, null, "INICIO_EXPLORACION", Map.of()));
        assertThat(servicio.ventanasActivasEnMemoria()).isEqualTo(2);

        reloj.avanzar(Duration.ofSeconds(11));
        assertThat(servicio.limpiarVentanasInactivas()).isEqualTo(2);
        assertThat(servicio.ventanasActivasEnMemoria()).isZero();

        servicio.registrar(actorA, new EventoExploracionIn(
                UUID.randomUUID(), sesionId, unidadOjoId, "ojo", "1.1.0-review",
                null, null, "INICIO_EXPLORACION", Map.of()));
        assertThat(servicio.ventanasActivasEnMemoria()).isEqualTo(1);
    }
}
