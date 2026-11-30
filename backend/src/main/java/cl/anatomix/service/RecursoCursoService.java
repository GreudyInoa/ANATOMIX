package cl.anatomix.service;

import cl.anatomix.dto.ArchivoCursoMetaIn;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.RecursoCursoOut;
import cl.anatomix.dto.VideoCursoIn;
import java.util.UUID;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Pageable;
import org.springframework.web.multipart.MultipartFile;

/** Gestión de materiales privados y videos de YouTube exclusivos de un curso docente. */
public interface RecursoCursoService {

    /** Descriptor de descarga autorizada de un archivo privado del curso. */
    record DescargaMaterial(Resource recurso, String nombreOriginal, String mimeType, long tamanoBytes) {}

    PageDto<RecursoCursoOut> listar(UUID actor, UUID cursoId, String q, String subtipo, Pageable pagina);

    RecursoCursoOut detalle(UUID actor, UUID cursoId, UUID recursoId);

    RecursoCursoOut crearVideo(UUID actor, UUID cursoId, VideoCursoIn entrada);

    RecursoCursoOut editarVideo(UUID actor, UUID cursoId, UUID recursoId, VideoCursoIn entrada);

    RecursoCursoOut crearArchivo(UUID actor, UUID cursoId, ArchivoCursoMetaIn datos, MultipartFile archivo);

    RecursoCursoOut editarArchivo(UUID actor, UUID cursoId, UUID recursoId, ArchivoCursoMetaIn datos, MultipartFile archivo);

    void eliminar(UUID actor, UUID cursoId, UUID recursoId, long version);

    DescargaMaterial descargarArchivo(UUID actor, UUID cursoId, UUID recursoId);
}
