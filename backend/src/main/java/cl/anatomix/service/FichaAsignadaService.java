package cl.anatomix.service;

import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaCrearIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaEditarIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaPublicarIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaDocenteDetalleOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaDocenteResumenOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaEstudianteDetalleOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaEstudianteResumenOut;
import java.util.List;
import java.util.UUID;

public interface FichaAsignadaService {
    List<FichaDocenteResumenOut> listarActivasPorInscripcion(UUID docenteActorId, UUID inscripcionId);
    List<FichaDocenteResumenOut> listarEliminadasPorInscripcion(UUID docenteActorId, UUID inscripcionId);
    FichaDocenteDetalleOut crear(UUID docenteActorId, UUID inscripcionId, FichaAsignadaCrearIn entrada);
    FichaDocenteDetalleOut detalleDocente(UUID docenteActorId, UUID fichaId);
    FichaDocenteDetalleOut editar(UUID docenteActorId, UUID fichaId, FichaAsignadaEditarIn entrada);
    FichaDocenteDetalleOut cambiarPublicacion(UUID docenteActorId, UUID fichaId, FichaAsignadaPublicarIn entrada);
    void eliminarLogicamente(UUID docenteActorId, UUID fichaId, Long versionEsperada);
    FichaDocenteDetalleOut restaurarABorrador(UUID docenteActorId, UUID fichaId, Long versionEsperada);

    List<FichaEstudianteResumenOut> listarPublicadasEstudiante(UUID estudianteId, UUID cursoId);
    FichaEstudianteDetalleOut detallePublicadaEstudiante(UUID estudianteId, UUID cursoId, UUID fichaId);
}
