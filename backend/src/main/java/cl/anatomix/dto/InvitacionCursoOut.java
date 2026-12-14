package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

/** Estado de la invitación privada de un curso; enmascara el código en {@code toString()}. */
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
