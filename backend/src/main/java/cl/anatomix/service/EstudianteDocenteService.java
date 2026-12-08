package cl.anatomix.service;

import cl.anatomix.dto.EstadoInscripcionIn;
import cl.anatomix.dto.EstudianteDetalleOut;
import cl.anatomix.dto.EstudiantesDocentePaginaOut;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

/**
 * Contrato de servicio del módulo docente para consultar el desempeño real de estudiantes
 * inscritos en cursos propios y administrar el estado de sus inscripciones.
 *
 * <p>Exige cuenta activa con rol {@code DOCENTE} y verifica propiedad estricta del curso en todas
 * las operaciones.
 */
public interface EstudianteDocenteService {

    /**
     * Lista paginadamente las inscripciones de los cursos activos propios con métricas agregadas de
     * avance, práctica unificada, estado del examen y resumen docente global.
     *
     * @param actor identificador del docente autenticado.
     * @param q término opcional de búsqueda por nombre o correo.
     * @param cursoId filtro opcional por un curso específico del docente.
     * @param estado filtro opcional por estado de inscripción ({@code ACTIVA} o {@code CANCELADA}).
     * @param pagina configuración de página y tamaño.
     * @return página de estudiantes junto con el resumen docente y la lista de cursos disponibles para filtrar.
     * @throws org.springframework.web.server.ResponseStatusException 400 si los filtros son inválidos; 401/403 sin permiso docente o propiedad del curso; 404 si el curso filtrado no existe.
     */
    default EstudiantesDocentePaginaOut listar(UUID actor, String q, UUID cursoId, String estado, Pageable pagina) {
        return listar(actor, q, cursoId, estado, null, pagina);
    }

    EstudiantesDocentePaginaOut listar(UUID actor, String q, UUID cursoId, String estado, String orden, Pageable pagina);

    /**
     * Consulta el detalle de inscripción y desempeño real de un estudiante en un curso propio.
     *
     * @param actor identificador del docente propietario del curso.
     * @param inscripcionId identificador de la inscripción estudiantil.
     * @return detalle de avance en práctica unificada, prácticas individuales y examen final.
     * @throws org.springframework.web.server.ResponseStatusException 403 si el curso pertenece a otro docente; 404 si la inscripción o el curso no existen.
     */
    EstudianteDetalleOut detalle(UUID actor, UUID inscripcionId);

    /**
     * Cambia el estado de una inscripción entre {@code ACTIVA} y {@code CANCELADA} aplicando
     * control optimista de versión ({@code @Version}).
     *
     * @param actor identificador del docente propietario del curso.
     * @param inscripcionId identificador de la inscripción a actualizar.
     * @param entrada estado destino y versión esperada.
     * @return detalle actualizado de la inscripción.
     * @throws org.springframework.web.server.ResponseStatusException 400 si el estado no es {@code ACTIVA} ni {@code CANCELADA}; 403 si es un curso ajeno; 404 si la inscripción no existe; 409 si ya tenía ese estado o difiere la versión.
     */
    EstudianteDetalleOut cambiarEstadoInscripcion(UUID actor, UUID inscripcionId, EstadoInscripcionIn entrada);
}
