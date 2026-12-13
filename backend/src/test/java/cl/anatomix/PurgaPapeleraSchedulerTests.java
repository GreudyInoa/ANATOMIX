package cl.anatomix;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import cl.anatomix.config.PapeleraD18Properties;
import cl.anatomix.service.AdminVideoService;
import cl.anatomix.service.AlmacenamientoMaterialesService;
import cl.anatomix.service.PurgaPapeleraService;
import cl.anatomix.service.impl.PurgaPapeleraScheduler;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class PurgaPapeleraSchedulerTests {
    @Test
    void procesaCursosVideosYArchivosCuandoEstaHabilitada() {
        PurgaPapeleraService cursos = mock(PurgaPapeleraService.class);
        AdminVideoService videos = mock(AdminVideoService.class);
        AlmacenamientoMaterialesService almacenamiento = mock(AlmacenamientoMaterialesService.class);
        PapeleraD18Properties propiedades = new PapeleraD18Properties();
        propiedades.setPurgaHabilitada(true);
        UUID cursoId = UUID.randomUUID();
        UUID archivoId = UUID.randomUUID();
        when(cursos.buscarCursosVencidos(any(Instant.class), eq(20))).thenReturn(List.of(cursoId));
        when(cursos.purgarCursoSiVencido(eq(cursoId), any(Instant.class)))
                .thenReturn(new PurgaPapeleraService.ResultadoPurgaCurso(true, cursoId, List.of(archivoId)));
        when(cursos.procesarArchivoPendiente(archivoId)).thenReturn(true);
        when(cursos.buscarArchivosPendientes(any(Instant.class), eq(60))).thenReturn(List.of());
        when(videos.purgarVencidos(any(Instant.class))).thenReturn(1);

        new PurgaPapeleraScheduler(cursos, propiedades, almacenamiento, videos).ejecutarCicloProgramado();

        verify(cursos).purgarCursoSiVencido(eq(cursoId), any(Instant.class));
        verify(videos).purgarVencidos(any(Instant.class));
        verify(cursos).procesarArchivoPendiente(archivoId);
        verify(almacenamiento).eliminarDirectorioCursoSiVacio(cursoId);
    }

    @Test
    void erroresDeCursosYVideosNoBloqueanReintentosDeArchivos() {
        PurgaPapeleraService cursos = mock(PurgaPapeleraService.class);
        AdminVideoService videos = mock(AdminVideoService.class);
        PapeleraD18Properties propiedades = new PapeleraD18Properties();
        propiedades.setPurgaHabilitada(true);
        UUID archivoId = UUID.randomUUID();
        when(cursos.buscarCursosVencidos(any(Instant.class), eq(20))).thenThrow(new IllegalStateException("fallo aislado"));
        when(videos.purgarVencidos(any(Instant.class))).thenThrow(new IllegalStateException("fallo aislado"));
        when(cursos.buscarArchivosPendientes(any(Instant.class), eq(60))).thenReturn(List.of(archivoId));

        Logger logger = (Logger) LoggerFactory.getLogger(PurgaPapeleraScheduler.class);
        ListAppender<ILoggingEvent> eventos = new ListAppender<>();
        eventos.start();
        logger.addAppender(eventos);
        try {
            assertDoesNotThrow(() -> new PurgaPapeleraScheduler(cursos, propiedades,
                    mock(AlmacenamientoMaterialesService.class), videos).ejecutarCicloProgramado());
            assertTrue(eventos.list.stream().anyMatch(e -> e.getFormattedMessage().contains("Falló el lote de purga de cursos docentes")));
            assertTrue(eventos.list.stream().anyMatch(e -> e.getFormattedMessage().contains("Falló la purga administrativa de videos")));
        } finally {
            logger.detachAppender(eventos);
            eventos.stop();
        }
        verify(cursos).procesarArchivoPendiente(archivoId);
    }

    @Test
    void siEstaPausadaSoloReintentaArchivosPendientes() {
        PurgaPapeleraService cursos = mock(PurgaPapeleraService.class);
        AdminVideoService videos = mock(AdminVideoService.class);
        PapeleraD18Properties propiedades = new PapeleraD18Properties();
        when(cursos.buscarArchivosPendientes(any(Instant.class), eq(60))).thenReturn(List.of());

        new PurgaPapeleraScheduler(cursos, propiedades,
                mock(AlmacenamientoMaterialesService.class), videos).ejecutarCicloProgramado();

        verify(cursos, never()).buscarCursosVencidos(any(Instant.class), eq(20));
        verify(videos, never()).purgarVencidos(any(Instant.class));
        verify(cursos).buscarArchivosPendientes(any(Instant.class), eq(60));
    }
}
