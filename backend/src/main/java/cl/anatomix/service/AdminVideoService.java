package cl.anatomix.service;

import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import java.util.UUID;
import java.time.Instant;
import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.data.domain.Pageable;

/**
 * Contrato de servicio para la administración de videos educativos generales de YouTube y su
 * consulta paginada por usuarios autenticados en el explorador anatómico.
 *
 * <p>Las operaciones administrativas exigen rol {@code ADMIN} vigente, validación de enlaces
 * YouTube, coherencia de la jerarquía anatómica unidad-modelo-estructura, unicidad de título
 * activo, control optimista de versión y auditoría administrativa.
 */
public interface AdminVideoService {

    /**
     * Lista paginadamente los videos educativos generales activos (no eliminados) para el panel administrativo.
     *
     * @param actor identificador del administrador autenticado.
     * @param q término opcional de búsqueda textual.
     * @param estado filtro opcional ({@code BORRADOR}, {@code PUBLICADA} o {@code ARCHIVADA}).
     * @param unidadId filtro opcional por unidad anatómica.
     * @param estructuraId filtro opcional por estructura anatómica.
     * @param pagina configuración de paginación y ordenamiento.
     * @return página de videos administrativos con metadatos anatómicos resueltos.
     * @throws org.springframework.web.server.ResponseStatusException 400 si el estado o búsqueda son inválidos; 401/403 sin rol {@code ADMIN} vigente.
     */
    PageDto<AdminDtos.VideoOut> listar(UUID actor, String q, String estado, UUID unidadId, UUID estructuraId, Pageable pagina);
    PageDto<AdminDtos.VideoOut> listarPorModelo(UUID actor, String q, String estado, UUID modeloId, Pageable pagina);

    /**
     * Crea un video educativo general validando el enlace de YouTube y la jerarquía anatómica, y audita la creación.
     *
     * @param actor identificador del administrador creador.
     * @param entrada datos del video, enlace YouTube, fuente, licencia opcional y bandera de publicación inmediata.
     * @return detalle del video creado.
     * @throws org.springframework.web.server.ResponseStatusException 400 si la versión inicial no es 0, el enlace YouTube o la anatomía son inválidos; 409 si ya existe un video activo con ese título.
     */
    AdminDtos.VideoOut crear(UUID actor, AdminDtos.VideoIn entrada);

    AdminDtos.VideoOut crearLocal(UUID actor, AdminDtos.VideoLocalIn entrada, MultipartFile archivo);
    AdminDtos.VideoOut reemplazarArchivo(UUID actor, UUID id, long version, MultipartFile archivo);
    AdminDtos.VideoOut editarLocal(UUID actor, UUID id, AdminDtos.VideoLocalIn entrada);
    Resource archivo(UUID actor, UUID id, boolean vistaAdmin);
    Resource miniatura(UUID actor, UUID id, boolean vistaAdmin);
    int purgarVencidos(Instant corte);

    /**
     * Consulta el detalle de un video educativo general no eliminado.
     *
     * @param actor identificador del administrador autenticado.
     * @param id identificador del video educativo.
     * @return detalle del video solicitado.
     * @throws org.springframework.web.server.ResponseStatusException 401/403 sin rol {@code ADMIN} vigente; 404 si no existe o está eliminado.
     */
    AdminDtos.VideoOut detalle(UUID actor, UUID id);

    /**
     * Actualiza un video educativo general activo verificando versión optimista, enlace YouTube y unicidad de título.
     *
     * @param actor identificador del administrador editor.
     * @param id identificador del video a modificar.
     * @param entrada nuevos datos y versión esperada.
     * @return video actualizado.
     * @throws org.springframework.web.server.ResponseStatusException 400 por datos o enlace inválidos; 404 si no existe; 409 por conflicto de versión o título duplicado.
     */
    AdminDtos.VideoOut editar(UUID actor, UUID id, AdminDtos.VideoIn entrada);

    /**
     * Ejecuta una transición de estado editorial ({@code PUBLICAR}, {@code BORRADOR},
     * {@code ARCHIVAR} o {@code RESTAURAR}) sobre un video activo con auditoría administrativa.
     *
     * @param actor identificador del administrador autenticado.
     * @param id identificador del video educativo.
     * @param version versión esperada para control optimista.
     * @param accion acción de transición solicitada.
     * @return video actualizado tras el cambio de estado.
     * @throws org.springframework.web.server.ResponseStatusException 400 si la acción no está admitida; 404 si no existe; 409 si la transición es inválida para el estado actual o difiere la versión.
     */
    AdminDtos.VideoOut cambiarEstado(UUID actor, UUID id, long version, String accion);

    /**
     * Envía un video educativo general activo a la papelera administrativa mediante baja lógica auditada.
     *
     * @param actor identificador del administrador autenticado.
     * @param id identificador del video a dar de baja.
     * @throws org.springframework.web.server.ResponseStatusException 401/403 sin rol {@code ADMIN} vigente; 404 si no existe o ya fue eliminado.
     */
    void eliminar(UUID actor, UUID id);

    /**
     * Lista paginadamente los videos educativos publicados disponibles para cualquier usuario autenticado activo.
     *
     * @param actor identificador del usuario autenticado.
     * @param unidadId filtro opcional por unidad anatómica.
     * @param estructuraId filtro opcional por identificador de estructura.
     * @param estructuraMeshKey filtro opcional por clave de malla 3D de la estructura.
     * @param soloGenerales si es {@code true}, restringe el resultado a videos generales sin estructura específica.
     * @param q término opcional de búsqueda textual.
     * @param pagina configuración de paginación y ordenamiento.
     * @return página de videos publicados coincidentes.
     * @throws org.springframework.web.server.ResponseStatusException 401 si la sesión no corresponde a un usuario activo; 400 si algún parámetro textual es inválido.
     */
    PageDto<AdminDtos.VideoOut> listarPublicados(
            UUID actor,
            UUID unidadId,
            UUID modeloId,
            UUID estructuraId,
            String estructuraMeshKey,
            boolean soloGenerales,
            String q,
            Pageable pagina);
}
