package cl.anatomix.service;

import cl.anatomix.dto.AmpliacionDirectaIn;
import cl.anatomix.dto.EstudianteDetalleOut;
import cl.anatomix.dto.RechazarAmpliacionIn;
import cl.anatomix.dto.ResolverAmpliacionIn;
import cl.anatomix.dto.SolicitudAmpliacionIn;
import cl.anatomix.dto.SolicitudAmpliacionOut;
import java.util.List;
import java.util.UUID;

public interface AmpliacionCursoService {
    SolicitudAmpliacionOut solicitar(UUID actor, UUID cursoId, SolicitudAmpliacionIn entrada);

    List<SolicitudAmpliacionOut> misSolicitudes(UUID actor, UUID cursoId);

    List<SolicitudAmpliacionOut> listarPorDocente(UUID actor, UUID cursoId, String estado);

    SolicitudAmpliacionOut aprobar(UUID actor, UUID solicitudId, ResolverAmpliacionIn entrada);

    SolicitudAmpliacionOut rechazar(UUID actor, UUID solicitudId, RechazarAmpliacionIn entrada);

    EstudianteDetalleOut concederDirecta(UUID actor, UUID inscripcionId, AmpliacionDirectaIn entrada);
}
