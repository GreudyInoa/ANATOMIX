package cl.anatomix.service;

import cl.anatomix.dto.ArchivoCursoMetaIn;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.RecursoCursoOut;
import cl.anatomix.dto.VideoCursoIn;
import java.util.UUID;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Pageable;
import org.springframework.web.multipart.MultipartFile;

/**
 * Contrato de servicio del módulo docente para gestionar materiales privados (PDF/PNG/JPEG) y
 * enlaces de YouTube exclusivos de un curso propio.
 *
 * <p>Exige rol {@code DOCENTE} vigente y propiedad del curso, valida compatibilidad anatómica,
 * unicidad de título y de video YouTube dentro del curso, aplica control optimista {@code @Version}
 * y coordina el ciclo de vida de archivos en disco con las transacciones SQL.
 */
public interface RecursoCursoService {

    /**
     * Descriptor de descarga autorizada de un archivo privado perteneciente a un curso.
     *
     * @param recurso recurso binario legible.
     * @param nombreOriginal nombre de archivo original sanitizado para la cabecera de descarga.
     * @param mimeType tipo MIME canónico verificado.
     * @param tamanoBytes tamaño exacto en bytes.
     */
    record DescargaMaterial(Resource recurso, String nombreOriginal, String mimeType, long tamanoBytes) {}

    /**
     * Lista paginadamente los materiales y videos activos de un curso propio.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param q término opcional de búsqueda textual.
     * @param subtipo filtro opcional ({@code ARCHIVO} o {@code VIDEO_YOUTUBE}).
     * @param pagina configuración de paginación y ordenamiento.
     * @return página de recursos del curso con nombres de modelo y estructura resueltos.
     * @throws org.springframework.web.server.ResponseStatusException 400 si el subtipo o búsqueda son inválidos; 401/403 sin permiso; 404 si el curso no existe.
     */
    PageDto<RecursoCursoOut> listar(UUID actor, UUID cursoId, String q, String subtipo, Pageable pagina);

    /**
     * Consulta el detalle de un recurso activo del curso.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param recursoId identificador del recurso.
     * @return detalle del recurso solicitado.
     * @throws org.springframework.web.server.ResponseStatusException 403/404 si no existe o no pertenece al curso propio.
     */
    RecursoCursoOut detalle(UUID actor, UUID cursoId, UUID recursoId);

    /**
     * Crea un recurso de video de YouTube validado y único dentro del curso.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param entrada metadatos, anatomía opcional del curso y URL de YouTube.
     * @return recurso de video creado.
     * @throws org.springframework.web.server.ResponseStatusException 400 si la versión inicial no es 0, el enlace YouTube o la anatomía son inválidos; 409 si el título o video ya existen en el curso.
     */
    RecursoCursoOut crearVideo(UUID actor, UUID cursoId, VideoCursoIn entrada);

    /**
     * Edita un recurso de video de YouTube existente verificando versión optimista y unicidad.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param recursoId identificador del recurso de video.
     * @param entrada nuevos datos y versión esperada.
     * @return recurso de video actualizado.
     * @throws org.springframework.web.server.ResponseStatusException 400 por datos inválidos; 404 si no existe; 409 si el recurso no es video, existe duplicado o difiere la versión.
     */
    RecursoCursoOut editarVideo(UUID actor, UUID cursoId, UUID recursoId, VideoCursoIn entrada);

    /**
     * Valida y almacena un archivo privado (PDF, PNG o JPG/JPEG) asociándolo al curso.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param datos metadatos del material y anatomía opcional del curso.
     * @param archivo archivo multipart validado en firma mágica, tipo y tamaño máximo.
     * @return recurso de archivo creado.
     * @throws org.springframework.web.server.ResponseStatusException 400 si la versión inicial no es 0 o el archivo/metadatos son inválidos; 409 si ya existe un recurso con ese título en el curso.
     */
    RecursoCursoOut crearArchivo(UUID actor, UUID cursoId, ArchivoCursoMetaIn datos, MultipartFile archivo);

    /**
     * Edita los metadatos de un archivo del curso y opcionalmente reemplaza su contenido binario.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param recursoId identificador del recurso de archivo.
     * @param datos nuevos metadatos y versión esperada.
     * @param archivo archivo de reemplazo opcional; si es {@code null} o vacío conserva el actual.
     * @return recurso actualizado.
     * @throws org.springframework.web.server.ResponseStatusException 400 por archivo o metadatos inválidos; 404 si no existe; 409 si no es un archivo, existe título duplicado o difiere la versión.
     */
    RecursoCursoOut editarArchivo(UUID actor, UUID cursoId, UUID recursoId, ArchivoCursoMetaIn datos, MultipartFile archivo);

    /**
     * Elimina lógicamente un recurso del curso validando su versión y programa la eliminación física del archivo exclusivo tras el commit.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param recursoId identificador del recurso a eliminar.
     * @param version versión optimista esperada.
     * @throws org.springframework.web.server.ResponseStatusException 404 si no existe; 409 ante conflicto de versión.
     */
    void eliminar(UUID actor, UUID cursoId, UUID recursoId, long version);

    /**
     * Obtiene el flujo binario y metadatos de descarga de un archivo privado para el docente propietario.
     *
     * @param actor identificador del docente propietario del curso.
     * @param cursoId identificador del curso.
     * @param recursoId identificador del recurso adjunto.
     * @return descriptor listo para respuesta HTTP segura.
     * @throws org.springframework.web.server.ResponseStatusException 404 si el recurso no existe o no es un archivo disponible.
     */
    DescargaMaterial descargarArchivo(UUID actor, UUID cursoId, UUID recursoId);
}
