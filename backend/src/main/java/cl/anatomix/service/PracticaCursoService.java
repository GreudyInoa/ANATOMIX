package cl.anatomix.service;

import cl.anatomix.dto.ActividadDisponibleOut;
import cl.anatomix.dto.AsociarPracticasIn;
import cl.anatomix.dto.OrdenPracticaIn;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.PracticaCursoIn;
import cl.anatomix.dto.PracticaCursoOut;
import cl.anatomix.dto.ReordenarIdsIn;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

/**
 * Contrato de servicio del módulo docente para administrar las prácticas educativas asociadas a
 * un curso privado.
 *
 * <p>Verifica rol {@code DOCENTE} vigente, propiedad del curso y de las actividades, compatibilidad
 * con los modelos/estructuras seleccionados en el curso, control optimista de versión y reglas D18
 * de protección de actividades compartidas entre cursos.
 */
public interface PracticaCursoService {

    /**
     * Lista paginadamente las prácticas activas asociadas a un curso propio del docente.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si los filtros son inválidos; 401/403 sin permiso docente o propiedad; 404 si el curso no existe.
     */
    PageDto<PracticaCursoOut> listar(UUID actor, UUID cursoId, String q, String tipo, UUID modeloId, Pageable pagina);

    /**
     * Consulta el detalle docente completo (con preguntas y claves) de una práctica asociada al curso.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si la actividad o curso son ajenos; 404 si no existe el vínculo o la actividad.
     */
    PracticaCursoOut detalle(UUID actor, UUID cursoId, UUID actividadId);

    /**
     * Crea una nueva práctica exclusiva del curso (entre 1 y 20 preguntas) y registra su vínculo de orden.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si la versión inicial no es 0, las preguntas o la anatomía no pertenecen al curso; 409 si ya existe una actividad activa propia con el mismo título.
     */
    PracticaCursoOut crear(UUID actor, UUID cursoId, PracticaCursoIn entrada);

    /**
     * Edita una práctica asociada al curso mientras permanezca en borrador y sin entregas registradas.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 por datos o anatomía inválidos; 403 si es ajena; 404 si no existe el vínculo; 409 si no está en borrador, registra intentos, hay título duplicado o difiere la versión.
     */
    PracticaCursoOut editar(UUID actor, UUID cursoId, UUID actividadId, PracticaCursoIn entrada);

    /** Actualiza el índice de orden de una práctica específica dentro del curso. */
    PracticaCursoOut actualizarOrden(UUID actor, UUID cursoId, UUID actividadId, OrdenPracticaIn entrada);

    /**
     * Reordena las prácticas activas del curso asignando posiciones secuenciales a partir de cero.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si existen identificadores repetidos o ajenos al curso; 403 si alguna actividad no pertenece al docente.
     */
    List<PracticaCursoOut> reordenar(UUID actor, UUID cursoId, ReordenarIdsIn entrada);

    /**
     * Lista paginadamente las actividades de la biblioteca docente aún no vinculadas al curso,
     * informando su compatibilidad anatómica con el curso.
     */
    PageDto<ActividadDisponibleOut> disponibles(UUID actor, UUID cursoId, String q, String tipo, UUID modeloId,
            Pageable pagina);

    /**
     * Asocia una o más actividades propias existentes al curso, convirtiendo en compartidas aquellas
     * que eran exclusivas de otro curso (regla D18).
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si hay duplicados o incompatibilidad anatómica; 403 si alguna actividad es ajena; 404 si alguna no existe o es un examen; 409 si ya estaba asociada al curso.
     */
    List<PracticaCursoOut> asociarExistentes(UUID actor, UUID cursoId, AsociarPracticasIn entrada);

    /**
     * Desvincula una práctica del curso conservando la actividad en la biblioteca docente.
     *
     * <p>Si la actividad era exclusiva de este curso, limpia su referencia {@code cursoId} para
     * evitar que una purga posterior D18 del curso la elimine.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si la práctica es ajena; 404 si no está asociada al curso.
     */
    void retirarDelCurso(UUID actor, UUID cursoId, UUID actividadId);

    void retirarDelCurso(UUID actor, UUID cursoId, UUID actividadId, boolean guardarEnBiblioteca);

    void retirarDelCurso(UUID actor, UUID cursoId, UUID actividadId, boolean guardarEnBiblioteca, String nuevoTitulo);

    PracticaCursoOut guardarEnBiblioteca(UUID actor, UUID cursoId, UUID actividadId);

    PracticaCursoOut guardarEnBiblioteca(UUID actor, UUID cursoId, UUID actividadId, String nuevoTitulo);

    PracticaCursoOut crearCopiaPersonalizada(UUID actor, UUID cursoId, UUID actividadId, boolean guardarEnBiblioteca);

    /**
     * Desvincula y elimina lógicamente una práctica únicamente cuando es exclusiva del curso indicado.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si es ajena; 404 si no existe el vínculo; 409 si la actividad es compartida con otros cursos o difiere la versión.
     */
    void eliminarExclusiva(UUID actor, UUID cursoId, UUID actividadId, long version);
}
