package cl.anatomix.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Configuración programable de retención en papelera (D18) y purga automática
 * por lotes.
 */
@Component
@ConfigurationProperties(prefix = "anatomix.papelera")
public class PapeleraD18Properties {
    private long retencionHoras = 168L;
    private long adminVideoRetencionHoras = 168L;

    private boolean purgaHabilitada = false;

    private boolean schedulerHabilitado = true;

    private int loteMaximo = 20;

    private int maxReintentosArchivos = 10;

    private long retrasoInicialMs = 60_000L;

    private long intervaloMs = 900_000L;

    public long getRetencionHoras() {
        return retencionHoras;
    }

    public long getAdminVideoRetencionHoras() { return adminVideoRetencionHoras; }

    public void setAdminVideoRetencionHoras(long horas) {
        if (horas > 0) this.adminVideoRetencionHoras = horas;
    }

    public Duration retencionAdminVideo() { return Duration.ofHours(adminVideoRetencionHoras); }

    public void setRetencionHoras(long retencionHoras) {
        if (retencionHoras > 0)
            this.retencionHoras = retencionHoras;
    }

    public boolean isPurgaHabilitada() {
        return purgaHabilitada;
    }

    public void setPurgaHabilitada(boolean purgaHabilitada) {
        this.purgaHabilitada = purgaHabilitada;
    }

    public boolean isSchedulerHabilitado() {
        return schedulerHabilitado;
    }

    public void setSchedulerHabilitado(boolean schedulerHabilitado) {
        this.schedulerHabilitado = schedulerHabilitado;
    }

    public int getLoteMaximo() {
        return loteMaximo;
    }

    public void setLoteMaximo(int loteMaximo) {
        if (loteMaximo > 0)
            this.loteMaximo = Math.min(loteMaximo, 200);
    }

    public int getMaxReintentosArchivos() {
        return maxReintentosArchivos;
    }

    public void setMaxReintentosArchivos(int maxReintentosArchivos) {
        if (maxReintentosArchivos > 0)
            this.maxReintentosArchivos = Math.min(maxReintentosArchivos, 50);
    }

    public long getRetrasoInicialMs() {
        return retrasoInicialMs;
    }

    public void setRetrasoInicialMs(long retrasoInicialMs) {
        if (retrasoInicialMs >= 0)
            this.retrasoInicialMs = retrasoInicialMs;
    }

    public long getIntervaloMs() {
        return intervaloMs;
    }

    public void setIntervaloMs(long intervaloMs) {
        if (intervaloMs >= 1000L)
            this.intervaloMs = intervaloMs;
    }

    public Duration retencion() {
        return Duration.ofHours(retencionHoras);
    }
}
