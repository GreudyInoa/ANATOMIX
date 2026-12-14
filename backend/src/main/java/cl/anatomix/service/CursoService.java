package cl.anatomix.service;

import cl.anatomix.dto.CursoIn;
import cl.anatomix.dto.CursoOut;
import cl.anatomix.dto.PageDto;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

/**
 * Contrato de servicio del módulo docente para la gestión de cursos propios, su configuración
 * anatómica, invitaciones automáticas por estado y papelera con retención D18 (168 horas).
 *
 * <p>Todas las operaciones exigen cuenta activa con rol {@code DOCENTE} y verifican propiedad del
 * curso, unicidad de nombre activo por docente y control optimista {@code @Version}.
 */
public interface CursoService {

    /**
     * Lista paginadamente los cursos activos ({@code BORRADOR} o {@code PUBLICADO}) del docente.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si el filtro de estado es inválido; 403 si no posee rol docente vigente.
     */
    PageDto<CursoOut> propios(UUID actor, String q, String estado, Pageable pagina);

    /**
     * Lista paginadamente los cursos propios que se encuentran en papelera lógica.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si no posee rol docente vigente.
     */
    PageDto<CursoOut> papelera(UUID actor, String q, Pageable pagina);

    /**
     * Crea un nuevo curso en estado {@code BORRADOR} validando unicidad de nombre y selecciones anatómicas.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si la versión inicial no es 0 o la anatomía es inválida; 403 sin rol docente vigente; 409 si ya existe otro curso activo del docente con el mismo nombre.
     */
    CursoOut crear(UUID actor, CursoIn entrada);

    /**
     * Consulta el detalle de un curso activo perteneciente al docente autenticado.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si el curso pertenece a otro docente; 404 si no existe o está en papelera.
     */
    CursoOut detalle(UUID actor, UUID id);

    /**
     * Actualiza un curso propio activo validando versión, unicidad de nombre y compatibilidad de prácticas activas.
     *
     * <p>Si se retiran modelos o estructuras del curso, impide el cambio cuando existen prácticas
     * activas vinculadas y limpia automáticamente las referencias huérfanas en recursos del curso.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 por anatomía inválida; 403 si es ajeno; 404 si no existe; 409 por conflicto de versión, nombre duplicado o prácticas activas que dependen de modelos/estructuras retirados.
     */
    CursoOut editar(UUID actor, UUID id, CursoIn entrada);

    /**
     * Cambia el estado del curso entre {@code BORRADOR} y {@code PUBLICADO} actualizando su invitación privada.
     *
     * <p>Al pasar a {@code PUBLICADO} asegura una invitación activa; al volver a {@code BORRADOR}
     * revoca todas las invitaciones activas del curso.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si el estado no es admitido; 403 si es ajeno; 404 si no existe; 409 si ya estaba en ese estado o difiere la versión.
     */
    CursoOut cambiarEstado(UUID actor, UUID id, long version, String estado);

    /**
     * Envía un curso propio a la papelera lógica, revoca sus invitaciones activas y registra auditoría D18.
     *
     * <p>Conserva las inscripciones durante la ventana de retención D18 configurada.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si es ajeno; 404 si no existe o ya estaba en papelera; 409 ante conflicto de versión.
     */
    void eliminar(UUID actor, UUID id, long version);

    /**
     * Restaura un curso propio desde la papelera dejándolo en estado {@code BORRADOR} dentro del plazo D18.
     *
     * <p>No reactiva invitaciones revocadas previamente y audita la restauración en
     * {@code AuditoriaPapeleraCurso}.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si es ajeno; 404 si no existe; 409 si no está en papelera, venció el plazo de retención D18, existe nombre duplicado o difiere la versión.
     */
    CursoOut restaurar(UUID actor, UUID id, long version);
}
