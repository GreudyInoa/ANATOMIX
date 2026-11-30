package cl.anatomix.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record PresentacionInvitacionOut(
        UUID cursoId,
        String cursoNombre,
        String cursoDescripcion,
        Integer duracionSemanas,
        String docenteNombre,
        int cantidadModelos,
        long cantidadMateriales,
        int cantidadPracticas,
        boolean tieneExamenFinal,
        boolean yaInscrito,
        boolean esDocentePropietario,
        UUID inscripcionId,
        Instant inscritoEn,
        List<ModeloBasico> modelosAnatomicos) {

    public record ModeloBasico(UUID modeloId, String unidadNombre, String unidadSlug) {}
}
