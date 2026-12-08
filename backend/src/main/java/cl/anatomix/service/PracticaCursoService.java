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
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param q término opcional de búsqueda textual.
     * @param tipo filtro opcional por modalidad ({@code QUIZ}, {@code VERDADERO_FALSO} o {@code MIXTA}).
     * @param modeloId filtro opcional por modelo anatómico asociado.
     * @param pagina configuración de paginación y ordenamiento.
     * @return página de prácticas del curso con metadatos de exclusividad y conteos.
     * @throws org.springframework.web.server.ResponseStatusException 400 si los filtros son inválidos; 401/403 sin permiso docente o propiedad; 404 si el curso no existe.
     */
    PageDto<PracticaCursoOut> listar(UUID actor, UUID cursoId, String q, String tipo, UUID modeloId, Pageable pagina);

    /**
     * Consulta el detalle docente completo (con preguntas y claves) de una práctica asociada al curso.
     *
     * @param actor identificador del docente propietario.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la práctica.
     * @return detalle completo de la práctica en el contexto del curso.
     * @throws org.springframework.web.server.ResponseStatusException 403 si la actividad o curso son ajenos; 404 si no existe el vínculo o la actividad.
     */
    PracticaCursoOut detalle(UUID actor, UUID cursoId, UUID actividadId);

    /**
     * Crea una nueva práctica exclusiva del curso (entre 1 y 20 preguntas) y registra su vínculo de orden.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param entrada datos, anatomía del curso y preguntas validadas de la práctica.
     * @return detalle docente completo de la práctica creada.
     * @throws org.springframework.web.server.ResponseStatusException 400 si la versión inicial no es 0, las preguntas o la anatomía no pertenecen al curso; 409 si ya existe una actividad activa propia con el mismo título.
     */
    PracticaCursoOut crear(UUID actor, UUID cursoId, PracticaCursoIn entrada);

    /**
     * Edita una práctica asociada al curso mientras permanezca en borrador y sin entregas registradas.
     *
     * @param actor identificador del docente propietario.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la práctica a editar.
     * @param entrada nuevos datos, preguntas, orden opcional y versión esperada.
     * @return detalle docente actualizado de la práctica.
     * @throws org.springframework.web.server.ResponseStatusException 400 por datos o anatomía inválidos; 403 si es ajena; 404 si no existe el vínculo; 409 si no está en borrador, registra intentos, hay título duplicado o difiere la versión.
     */
    PracticaCursoOut editar(UUID actor, UUID cursoId, UUID actividadId, PracticaCursoIn entrada);

    /**
     * Actualiza el índice de orden de una práctica específica dentro del curso.
     *
     * @param actor identificador del docente propietario.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la práctica.
     * @param entrada nuevo índice de orden.
     * @return resumen actualizado de la práctica con el nuevo orden.
     */
    PracticaCursoOut actualizarOrden(UUID actor, UUID cursoId, UUID actividadId, OrdenPracticaIn entrada);

    /**
     * Reordena las prácticas activas del curso asignando posiciones secuenciales a partir de cero.
     *
     * @param actor identificador del docente propietario.
     * @param cursoId identificador del curso.
     * @param entrada lista sin duplicados de identificadores de actividades pertenecientes al curso.
     * @return lista resultante de prácticas en el orden persistido.
     * @throws org.springframework.web.server.ResponseStatusException 400 si existen identificadores repetidos o ajenos al curso; 403 si alguna actividad no pertenece al docente.
     */
    List<PracticaCursoOut> reordenar(UUID actor, UUID cursoId, ReordenarIdsIn entrada);

    /**
     * Lista paginadamente las actividades de la biblioteca docente aún no vinculadas al curso,
     * informando su compatibilidad anatómica con el curso.
     *
     * @param actor identificador del docente propietario.
     * @param cursoId identificador del curso destino.
     * @param q término opcional de búsqueda textual.
     * @param tipo filtro opcional por modalidad práctica.
     * @param modeloId filtro opcional por modelo anatómico.
     * @param pagina configuración de paginación y ordenamiento.
     * @return página de actividades candidatas con indicador y motivo de compatibilidad.
     */
    PageDto<ActividadDisponibleOut> disponibles(UUID actor, UUID cursoId, String q, String tipo, UUID modeloId,
            Pageable pagina);

    /**
     * Asocia una o más actividades propias existentes al curso, convirtiendo en compartidas aquellas
     * que eran exclusivas de otro curso (regla D18).
     *
     * @param actor identificador del docente propietario.
     * @param cursoId identificador del curso destino.
     * @param entrada identificadores únicos de actividades a asociar.
     * @return lista de vínculos creados en orden de inserción.
     * @throws org.springframework.web.server.ResponseStatusException 400 si hay duplicados o incompatibilidad anatómica; 403 si alguna actividad es ajena; 404 si alguna no existe o es un examen; 409 si ya estaba asociada al curso.
     */
    List<PracticaCursoOut> asociarExistentes(UUID actor, UUID cursoId, AsociarPracticasIn entrada);

    /**
     * Desvincula una práctica del curso conservando la actividad en la biblioteca docente.
     *
     * <p>Si la actividad era exclusiva de este curso, limpia su referencia {@code cursoId} para
     * evitar que una purga posterior D18 del curso la elimine.
     *
     * @param actor identificador del docente propietario.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la práctica a desvincular.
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
     * @param actor identificador del docente propietario.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la práctica exclusiva.
     * @param version versión optimista esperada de la actividad.
     * @throws org.springframework.web.server.ResponseStatusException 403 si es ajena; 404 si no existe el vínculo; 409 si la actividad es compartida con otros cursos o difiere la versión.
     */
    void eliminarExclusiva(UUID actor, UUID cursoId, UUID actividadId, long version);
}
