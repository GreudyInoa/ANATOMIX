package cl.anatomix.service.impl;

import cl.anatomix.entity.Curso;
import cl.anatomix.entity.InscripcionCurso;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.springframework.stereotype.Component;

/**
 * Fuente única de autoridad en el servidor para evaluar vencimientos generales y ampliaciones
 * individuales de plazo en los cursos educativos.
 */
@Component
public class PoliticaPlazosCurso {
    public static final String EDU_VIGENTE = "VIGENTE";
    public static final String EDU_AMPLIADO = "AMPLIADO";
    public static final String EDU_FINALIZADO = "FINALIZADO";

    private final Clock reloj;

    public PoliticaPlazosCurso(Clock reloj) {
        this.reloj = reloj;
    }

    public Instant ahora() {
        return Instant.now(reloj);
    }

    public Instant calcularFechaFinDesdePrimeraPublicacion(Instant primeraPublicacion, int duracionSemanas) {
        return primeraPublicacion.plus((long) duracionSemanas * 7L, ChronoUnit.DAYS);
    }

    public Instant fechaLimiteGeneral(Curso curso) {
        if (curso == null) {
            return null;
        }
        if (curso.getFechaFinGeneral() != null) {
            return curso.getFechaFinGeneral();
        }
        if (curso.getPrimeraPublicacionEn() != null
                && curso.getDuracionSemanas() != null
                && curso.getDuracionSemanas() > 0) {
            return curso.getPrimeraPublicacionEn().plus(curso.getDuracionSemanas().longValue() * 7L, ChronoUnit.DAYS);
        }
        return null;
    }

    public boolean estaFinalizadoGeneral(Curso curso) {
        if (curso == null || !Curso.PUBLICADO.equals(curso.getEstado())) {
            return false;
        }
        Instant fin = fechaLimiteGeneral(curso);
        return fin != null && !ahora().isBefore(fin);
    }

    public String estadoEfectivo(Curso curso) {
        if (curso == null) {
            return Curso.BORRADOR;
        }
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            return Curso.ELIMINADO;
        }
        if (Curso.BORRADOR.equals(curso.getEstado())) {
            return Curso.BORRADOR;
        }
        return estaFinalizadoGeneral(curso) ? Curso.FINALIZADO : Curso.PUBLICADO;
    }

    public Instant fechaLimiteEfectiva(Curso curso, InscripcionCurso inscripcion) {
        return fechaLimiteEfectiva(fechaLimiteGeneral(curso),
                inscripcion != null ? inscripcion.getFechaLimiteIndividual() : null);
    }

    public Instant fechaLimiteEfectiva(Instant fechaFinGeneral, Instant fechaLimiteIndividual) {
        if (fechaFinGeneral == null) {
            return fechaLimiteIndividual;
        }
        if (fechaLimiteIndividual != null && fechaLimiteIndividual.isAfter(fechaFinGeneral)) {
            return fechaLimiteIndividual;
        }
        return fechaFinGeneral;
    }

    public boolean tieneAmpliacionActiva(Curso curso, InscripcionCurso inscripcion) {
        return tieneAmpliacionActiva(fechaLimiteGeneral(curso),
                inscripcion != null ? inscripcion.getFechaLimiteIndividual() : null);
    }

    public boolean tieneAmpliacionActiva(Instant fechaFinGeneral, Instant fechaLimiteIndividual) {
        if (fechaLimiteIndividual == null) {
            return false;
        }
        if (fechaFinGeneral != null && !fechaLimiteIndividual.isAfter(fechaFinGeneral)) {
            return false;
        }
        return ahora().isBefore(fechaLimiteIndividual);
    }

    public boolean puedeIniciarEvaluaciones(Curso curso, InscripcionCurso inscripcion) {
        if (curso == null || !Curso.PUBLICADO.equals(curso.getEstado())) {
            return false;
        }
        if (inscripcion == null || !inscripcion.estaActiva()) {
            return false;
        }
        Instant limite = fechaLimiteEfectiva(curso, inscripcion);
        return limite == null || ahora().isBefore(limite);
    }

    public String estadoEducativoEstudiante(Curso curso, InscripcionCurso inscripcion) {
        if (curso == null || !Curso.PUBLICADO.equals(curso.getEstado())) {
            return curso != null ? curso.getEstado() : Curso.BORRADOR;
        }
        boolean generalVencido = estaFinalizadoGeneral(curso);
        if (!generalVencido) {
            return EDU_VIGENTE;
        }
        return puedeIniciarEvaluaciones(curso, inscripcion) ? EDU_AMPLIADO : EDU_FINALIZADO;
    }
}
