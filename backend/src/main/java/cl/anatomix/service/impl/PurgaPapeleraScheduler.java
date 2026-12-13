package cl.anatomix.service.impl;

import cl.anatomix.config.PapeleraD18Properties;
import cl.anatomix.service.AlmacenamientoMaterialesService;
import cl.anatomix.service.PurgaPapeleraService;
import cl.anatomix.service.AdminVideoService;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Planificador en segundo plano de la purga definitiva D18 de cursos vencidos en papelera.
 *
 * <p>Se ejecuta periódicamente de forma independiente del navegador mediante {@link Scheduled},
 * evita solapamientos en proceso mediante {@link AtomicBoolean} y coordina cada lote de purga
 * transaccional en {@link PurgaPapeleraService} con la limpieza física post-commit y reintentos
 * recuperables de archivos pendientes.
 */
@Component
public class PurgaPapeleraScheduler {
    private static final Logger LOG = LoggerFactory.getLogger(PurgaPapeleraScheduler.class);

    private final PurgaPapeleraService purgaService;
    private final PapeleraD18Properties propiedades;
    private final AlmacenamientoMaterialesService almacenamiento;
    private final AdminVideoService videos;
    private final AtomicBoolean enEjecucion = new AtomicBoolean(false);

    public PurgaPapeleraScheduler(
            PurgaPapeleraService purgaService,
            PapeleraD18Properties propiedades,
            AlmacenamientoMaterialesService almacenamiento,
            AdminVideoService videos) {
        this.purgaService = purgaService;
        this.propiedades = propiedades;
        this.almacenamiento = almacenamiento;
        this.videos = videos;
    }

    /**
     * Ejecuta un ciclo no solapado de purga D18 si la propiedad {@code purgaHabilitada} está activa.
     *
     * <p>Primero procesa el lote acotado de cursos cuyo plazo de retención ya venció (registrando
     * errores controlados por curso sin detener el resto del lote) y luego reintenta la eliminación
     * física de archivos encolados pendientes.
     */
    @Scheduled(
            fixedDelayString = "${anatomix.papelera.intervalo-ms:900000}",
            initialDelayString = "${anatomix.papelera.retraso-inicial-ms:60000}")
    public void ejecutarCicloProgramado() {
        if (!enEjecucion.compareAndSet(false, true)) {
            return;
        }
        try {
            if (propiedades.isPurgaHabilitada()) {
                try {
                    ejecutarLoteVencidos();
                } catch (RuntimeException ex) {
                    LOG.error("Falló el lote de purga de cursos docentes: {}", ex.getClass().getSimpleName());
                }
                try {
                    int purgados = videos.purgarVencidos(Instant.now().minus(propiedades.retencionAdminVideo()));
                    if (purgados > 0) LOG.info("Purga administrativa: {} video(s) vencido(s) eliminados.", purgados);
                } catch (RuntimeException ex) {
                    LOG.error("Falló la purga administrativa de videos: {}", ex.getClass().getSimpleName());
                }
            }
            try {
                reintentarArchivosPendientes();
            } catch (RuntimeException ex) {
                LOG.error("Falló la consulta o limpieza de archivos pendientes: {}", ex.getClass().getSimpleName());
            }
        } finally {
            enEjecucion.set(false);
        }
    }

    private void ejecutarLoteVencidos() {
        Instant corte = Instant.now().minus(propiedades.retencion());
        List<UUID> candidatos = purgaService.buscarCursosVencidos(corte, propiedades.getLoteMaximo());
        if (candidatos.isEmpty()) {
            return;
        }
        int purgados = 0;
        for (UUID cursoId : candidatos) {
            try {
                PurgaPapeleraService.ResultadoPurgaCurso resultado = purgaService.purgarCursoSiVencido(cursoId, corte);
                if (resultado.purgado()) {
                    purgados++;
                    limpiarArchivosPostCommit(resultado);
                }
            } catch (RuntimeException ex) {
                String tipoError = ex.getClass().getSimpleName();
                LOG.error("Fallo controlado al purgar curso vencido {} en ciclo D18: {}", cursoId, tipoError);
                try {
                    purgaService.registrarErrorPurga(cursoId, tipoError);
                } catch (RuntimeException ignored) {
                    LOG.warn("No se pudo registrar auditoría de error de purga para curso {}", cursoId);
                }
            }
        }
        if (purgados > 0) {
            LOG.info("Ciclo D18 finalizado: {} curso(s) vencido(s) purgado(s) definitivamente.", purgados);
        }
    }

    private void limpiarArchivosPostCommit(PurgaPapeleraService.ResultadoPurgaCurso resultado) {
        boolean todosEliminados = true;
        for (UUID pendienteId : resultado.archivosPendientesIds()) {
            boolean eliminado = purgaService.procesarArchivoPendiente(pendienteId);
            if (!eliminado) {
                todosEliminados = false;
            }
        }
        if (todosEliminados) {
            almacenamiento.eliminarDirectorioCursoSiVacio(resultado.cursoId());
        }
    }

    private void reintentarArchivosPendientes() {
        List<UUID> pendientes = purgaService.buscarArchivosPendientes(
                Instant.now(), Math.max(propiedades.getLoteMaximo() * 3, 30));
        if (pendientes.isEmpty()) {
            return;
        }
        Set<UUID> procesados = new HashSet<>(pendientes.size());
        for (UUID pendienteId : pendientes) {
            if (procesados.add(pendienteId)) {
                purgaService.procesarArchivoPendiente(pendienteId);
            }
        }
    }
}
