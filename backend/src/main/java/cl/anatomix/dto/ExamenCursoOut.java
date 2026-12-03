package cl.anatomix.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Vista docente completa del examen final de un curso privado.
 *
 * @param id identificador de la actividad de examen (nulo si aún no existe).
 * @param cursoId identificador del curso propietario.
 * @param configurado indica si el examen ya fue creado en base de datos.
 * @param titulo título del examen final.
 * @param instrucciones instrucciones configuradas para el estudiante.
 * @param estado estado editorial actual del examen.
 * @param tiempoLimiteMinutos tiempo límite en minutos (puede ser nulo).
 * @param intentosPermitidos máximo de intentos habilitados.
 * @param porcentajeAprobacion porcentaje mínimo para aprobar.
 * @param cantidadPreguntas cantidad de preguntas configuradas.
 * @param puntajeTotal suma total de puntos de las preguntas.
 * @param tieneIntentos indica si existen intentos estudiantiles registrados.
 * @param puedeEditar indica si el examen puede modificarse actualmente.
 * @param version versión optimista vigente.
 * @param creadoEn instante de creación.
 * @param actualizadoEn instante de última actualización.
 * @param preguntas lista ordenada de preguntas con soluciones para edición docente.
 */
public record ExamenCursoOut(
        UUID id,
        UUID cursoId,
        boolean configurado,
        String titulo,
        String instrucciones,
        String estado,
        Integer tiempoLimiteMinutos,
        int intentosPermitidos,
        int porcentajeAprobacion,
        int cantidadPreguntas,
        BigDecimal puntajeTotal,
        boolean tieneIntentos,
        boolean puedeEditar,
        long version,
        Instant creadoEn,
        Instant actualizadoEn,
        List<PreguntaMotorOut> preguntas) {}
