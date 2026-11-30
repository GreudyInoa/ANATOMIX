package cl.anatomix.service;

import cl.anatomix.dto.EstadoInscripcionIn;
import cl.anatomix.dto.EstudianteDetalleOut;
import cl.anatomix.dto.EstudiantesDocentePaginaOut;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

/** Consulta y gestión docente de inscripciones estudiantiles dentro de cursos propios. */
public interface EstudianteDocenteService {

    /** Lista inscripciones de los cursos activos propios con métricas reales y filtros. */
    EstudiantesDocentePaginaOut listar(UUID actor, String q, UUID cursoId, String estado, Pageable pagina);

    /** Consulta el detalle real de una inscripción estudiantil en un curso propio. */
    EstudianteDetalleOut detalle(UUID actor, UUID inscripcionId);

    /** Actualiza el estado de una inscripción (ACTIVA/CANCELADA) en un curso propio con @Version. */
    EstudianteDetalleOut cambiarEstadoInscripcion(UUID actor, UUID inscripcionId, EstadoInscripcionIn entrada);
}
