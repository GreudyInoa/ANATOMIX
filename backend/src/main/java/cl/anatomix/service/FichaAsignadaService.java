package cl.anatomix.service;

import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaCrearIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaEditarIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaPublicarIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaDocenteDetalleOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaDocenteResumenOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaEstudianteDetalleOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaEstudianteResumenOut;
import cl.anatomix.dto.PageDto;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

public interface FichaAsignadaService {
    PageDto<FichaDocenteResumenOut> listarActivasPorInscripcion(
            UUID docenteActorId, UUID inscripcionId, String q, String estado, Pageable pageable);
    PageDto<FichaDocenteResumenOut> listarEliminadasPorInscripcion(
            UUID docenteActorId, UUID inscripcionId, String q, Pageable pageable);
    FichaDocenteDetalleOut crear(UUID docenteActorId, UUID inscripcionId, FichaAsignadaCrearIn entrada);
    FichaDocenteDetalleOut detalleDocente(UUID docenteActorId, UUID fichaId);
    FichaDocenteDetalleOut editar(UUID docenteActorId, UUID fichaId, FichaAsignadaEditarIn entrada);
    FichaDocenteDetalleOut cambiarPublicacion(UUID docenteActorId, UUID fichaId, FichaAsignadaPublicarIn entrada);
    void eliminarLogicamente(UUID docenteActorId, UUID fichaId, Long versionEsperada);
    FichaDocenteDetalleOut restaurarABorrador(UUID docenteActorId, UUID fichaId, Long versionEsperada);

    PageDto<FichaEstudianteResumenOut> listarPublicadasEstudiante(
            UUID estudianteId, UUID cursoId, String q, Pageable pageable);
    FichaEstudianteDetalleOut detallePublicadaEstudiante(UUID estudianteId, UUID cursoId, UUID fichaId);
}
