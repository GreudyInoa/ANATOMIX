package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

/**
 * Estado actual de la invitación privada de un curso docente. Nunca expone el código en toString().
 *
 * @param cursoId identificador del curso.
 * @param cursoNombre nombre del curso.
 * @param cursoEstado estado editorial del curso.
 * @param invitacionId identificador de la invitación activa (nulo si no aplica).
 * @param codigo código privado de invitación vigente.
 * @param enlace enlace completo de unión generado con {@code anatomix.origen}.
 * @param estado estado de la invitación.
 * @param activa indica si la invitación está vigente y utilizable.
 * @param creadoEn instante de emisión de la invitación.
 * @param expiraEn instante opcional de expiración.
 * @param version versión optimista de la invitación.
 * @param cantidadInscritos número de estudiantes con inscripción activa en el curso.
 */
public record InvitacionCursoOut(
        UUID cursoId,
        String cursoNombre,
        String cursoEstado,
        UUID invitacionId,
        String codigo,
        String enlace,
        String estado,
        boolean activa,
        Instant creadoEn,
        Instant expiraEn,
        long version,
        long cantidadInscritos) {

    @Override
    public String toString() {
        return "InvitacionCursoOut[cursoId=" + cursoId + ", estado=" + estado
                + ", activa=" + activa + ", cantidadInscritos=" + cantidadInscritos + "]";
    }
}
