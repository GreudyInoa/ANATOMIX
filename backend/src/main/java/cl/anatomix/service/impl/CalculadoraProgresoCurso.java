package cl.anatomix.service.impl;

import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.IntentoActividad;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;

/**
 * Reglas puras de cálculo de porcentajes, progreso de curso y estado de aprobación de examen
 * compartidas por las vistas estudiantil, docente y de evaluación.
 */
final class CalculadoraProgresoCurso {
    static final String PROGRESO_NO_DISPONIBLE = "NO_DISPONIBLE";
    static final String PROGRESO_SIN_ACTIVIDAD = "SIN_ACTIVIDAD";
    static final String PROGRESO_CON_PROGRESO = "CON_PROGRESO";

    static final String EXAMEN_NO_DISPONIBLE = "NO_DISPONIBLE";
    static final String EXAMEN_PENDIENTE = "PENDIENTE";
    static final String EXAMEN_APROBADO = "APROBADO";
    static final String EXAMEN_REPROBADO = "REPROBADO";

    static final int UMBRAL_APROBACION_DEFECTO = 70;

    private CalculadoraProgresoCurso() {}

    record CalculoProgreso(Integer porcentaje, String estado) {}

    record IntentoExamenDatos(
            String estado,
            BigDecimal puntaje,
            BigDecimal puntajeMaximo,
            Boolean aprobado,
            Instant entregadoEn,
            Instant iniciadoEn) {}

    record EvaluacionExamen(
            String estado,
            int cantidadEntregados,
            BigDecimal mejorPuntaje,
            BigDecimal puntajeMaximo,
            Integer mejorPorcentaje,
            Instant ultimoIntentoEn) {}

    static BigDecimal calcularPorcentajeDecimal(BigDecimal obtenido, BigDecimal maximo) {
        if (maximo == null || maximo.compareTo(BigDecimal.ZERO) <= 0 || obtenido == null) {
            return BigDecimal.ZERO;
        }
        return obtenido.multiply(BigDecimal.valueOf(100)).divide(maximo, 2, RoundingMode.HALF_UP);
    }

    static Integer calcularPorcentajeEntero(BigDecimal obtenido, BigDecimal maximo) {
        if (maximo == null || maximo.compareTo(BigDecimal.ZERO) <= 0 || obtenido == null) {
            return null;
        }
        int porcentaje = obtenido.multiply(BigDecimal.valueOf(100))
                .divide(maximo, 0, RoundingMode.HALF_UP)
                .intValue();
        return Math.max(0, Math.min(100, porcentaje));
    }

    static CalculoProgreso calcularProgreso(
            int practicasTotal,
            int practicasCompletadas,
            boolean tieneExamen,
            boolean examenEntregado,
            int totalActividad) {
        int totalEvaluables = practicasTotal + (tieneExamen ? 1 : 0);
        if (totalEvaluables == 0) {
            return new CalculoProgreso(null, PROGRESO_NO_DISPONIBLE);
        }
        if (totalActividad == 0) {
            return new CalculoProgreso(null, PROGRESO_SIN_ACTIVIDAD);
        }
        int completados = practicasCompletadas + (examenEntregado ? 1 : 0);
        int porcentaje = (int) Math.min(100, Math.round((completados * 100.0) / totalEvaluables));
        return new CalculoProgreso(porcentaje, PROGRESO_CON_PROGRESO);
    }

    static EvaluacionExamen evaluarExamen(Actividad examen, List<IntentoExamenDatos> lista, BigDecimal maxFallback) {
        List<IntentoExamenDatos> entregados = lista.stream()
                .filter(i -> IntentoActividad.ESTADO_ENTREGADO.equals(i.estado()))
                .toList();
        if (entregados.isEmpty()) {
            return new EvaluacionExamen(EXAMEN_PENDIENTE, 0, null, maxFallback, null, null);
        }

        int umbral = examen.getPorcentajeAprobacion() != null
                ? examen.getPorcentajeAprobacion()
                : UMBRAL_APROBACION_DEFECTO;
        boolean algunAprobado = false;
        BigDecimal mejorPuntaje = null;
        BigDecimal puntajeMaximoRef = maxFallback;
        Integer mejorPorcentaje = null;
        Instant ultimoEn = null;

        for (IntentoExamenDatos intento : entregados) {
            BigDecimal max = intento.puntajeMaximo() != null
                    && intento.puntajeMaximo().compareTo(BigDecimal.ZERO) > 0
                    ? intento.puntajeMaximo()
                    : maxFallback;
            Integer porcentaje = calcularPorcentajeEntero(intento.puntaje(), max);
            boolean intentoAprobado = Boolean.TRUE.equals(intento.aprobado())
                    || (intento.aprobado() == null && porcentaje != null && porcentaje >= umbral);
            if (intentoAprobado) {
                algunAprobado = true;
            }
            if (intento.puntaje() != null
                    && (mejorPuntaje == null || intento.puntaje().compareTo(mejorPuntaje) > 0)) {
                mejorPuntaje = intento.puntaje();
                puntajeMaximoRef = max;
            }
            if (porcentaje != null && (mejorPorcentaje == null || porcentaje > mejorPorcentaje)) {
                mejorPorcentaje = porcentaje;
            }
            Instant fechaIntento = intento.entregadoEn() != null ? intento.entregadoEn() : intento.iniciadoEn();
            if (ultimoEn == null || (fechaIntento != null && fechaIntento.isAfter(ultimoEn))) {
                ultimoEn = fechaIntento;
            }
        }
        String estado = algunAprobado ? EXAMEN_APROBADO : EXAMEN_REPROBADO;
        return new EvaluacionExamen(estado, entregados.size(), mejorPuntaje, puntajeMaximoRef, mejorPorcentaje, ultimoEn);
    }
}
