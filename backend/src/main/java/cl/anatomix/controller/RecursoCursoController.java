package cl.anatomix.controller;

import cl.anatomix.dto.ArchivoCursoMetaIn;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.RecursoCursoOut;
import cl.anatomix.dto.VideoCursoIn;
import cl.anatomix.service.RecursoCursoService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.util.Set;
import java.util.UUID;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/**
 * Controlador REST del módulo docente para gestionar materiales adjuntos y videos de YouTube
 * pertenecientes a un curso propio.
 *
 * <p>Opera bajo {@code /api/docente/cursos/{cursoId}/recursos} con autoridad {@code DOCENTE} y
 * entrega archivos privados con cabeceras {@code Cache-Control: no-store},
 * {@code X-Content-Type-Options: nosniff} y {@code Content-Security-Policy: default-src 'none'; sandbox}.
 * Delega validaciones de archivo, enlaces de YouTube y propiedad en {@link RecursoCursoService}.
 */
@RestController
@Validated
@RequestMapping("/api/docente/cursos/{cursoId}/recursos")
public class RecursoCursoController {
    private static final Set<String> ORDENES_PERMITIDOS = Set.of("creadoEn", "actualizadoEn", "titulo", "subtipo");
    private static final Set<String> DISPOSICIONES = Set.of("attachment", "inline");

    private final RecursoCursoService servicio;

    public RecursoCursoController(RecursoCursoService servicio) {
        this.servicio = servicio;
    }

    /**
     * Lista paginadamente los materiales y videos asociados a un curso propio del docente.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param q término opcional de búsqueda textual.
     * @param subtipo filtro opcional por subtipo de recurso.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio {@code campo,direccion} permitido ({@code creadoEn}, {@code actualizadoEn}, {@code titulo} o {@code subtipo}).
     * @return página de recursos del curso.
     * @throws ResponseStatusException con estado 400 si el criterio {@code sort} no está admitido.
     */
    @Operation(summary = "Listar y buscar materiales y videos del curso")
    @GetMapping
    public PageDto<RecursoCursoOut> listar(
            Principal actor,
            @PathVariable UUID cursoId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String subtipo,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "creadoEn,desc") String sort) {
        return servicio.listar(id(actor), cursoId, q, subtipo, pagina(page, size, sort));
    }

    /**
     * Consulta el detalle de un recurso perteneciente a un curso propio.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param recursoId identificador del recurso.
     * @return detalle del recurso solicitado.
     */
    @Operation(summary = "Consultar detalle de un recurso del curso")
    @GetMapping("/{recursoId}")
    public RecursoCursoOut detalle(Principal actor, @PathVariable UUID cursoId, @PathVariable UUID recursoId) {
        return servicio.detalle(id(actor), cursoId, recursoId);
    }

    /**
     * Agrega un enlace validado de video de YouTube como recurso del curso.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param entrada metadatos y URL validada del video.
     * @return respuesta HTTP 201 con cabecera {@code Location} y el recurso creado.
     */
    @Operation(summary = "Agregar un enlace de video de YouTube al curso")
    @PostMapping(path = "/videos", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<RecursoCursoOut> crearVideo(
            Principal actor,
            @PathVariable UUID cursoId,
            @Valid @RequestBody VideoCursoIn entrada) {
        RecursoCursoOut salida = servicio.crearVideo(id(actor), cursoId, entrada);
        return ResponseEntity.created(URI.create("/api/docente/cursos/" + cursoId + "/recursos/" + salida.id()))
                .body(salida);
    }

    /**
     * Edita un recurso de video del curso verificando el control optimista de versión.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param recursoId identificador del recurso de video.
     * @param entrada nuevos datos validados del video.
     * @return recurso de video actualizado.
     */
    @Operation(summary = "Editar un video de YouTube del curso con control de versión")
    @PutMapping(path = "/{recursoId}/video", consumes = MediaType.APPLICATION_JSON_VALUE)
    public RecursoCursoOut editarVideo(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID recursoId,
            @Valid @RequestBody VideoCursoIn entrada) {
        return servicio.editarVideo(id(actor), cursoId, recursoId, entrada);
    }

    /**
     * Carga un archivo privado (PDF, PNG o JPG/JPEG) y lo asocia al curso.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param datos metadatos validados del material adjunto.
     * @param archivo parte multipart con el contenido binario del material.
     * @return respuesta HTTP 201 con cabecera {@code Location} y el recurso creado.
     */
    @Operation(summary = "Subir un archivo privado (PDF, PNG o JPG/JPEG) al curso")
    @PostMapping(path = "/archivos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<RecursoCursoOut> crearArchivo(
            Principal actor,
            @PathVariable UUID cursoId,
            @Valid @RequestPart("datos") ArchivoCursoMetaIn datos,
            @RequestPart("archivo") MultipartFile archivo) {
        RecursoCursoOut salida = servicio.crearArchivo(id(actor), cursoId, datos, archivo);
        return ResponseEntity.created(URI.create("/api/docente/cursos/" + cursoId + "/recursos/" + salida.id()))
                .body(salida);
    }

    /**
     * Actualiza los metadatos de un material adjunto y opcionalmente reemplaza su archivo binario.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param recursoId identificador del recurso adjunto.
     * @param datos nuevos metadatos validados y versión esperada.
     * @param archivo nuevo archivo binario opcional; si es {@code null}, conserva el archivo actual.
     * @return recurso actualizado.
     */
    @Operation(summary = "Editar metadatos y opcionalmente reemplazar el archivo de un material del curso")
    @PutMapping(path = "/{recursoId}/archivo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public RecursoCursoOut editarArchivo(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID recursoId,
            @Valid @RequestPart("datos") ArchivoCursoMetaIn datos,
            @RequestPart(value = "archivo", required = false) MultipartFile archivo) {
        return servicio.editarArchivo(id(actor), cursoId, recursoId, datos, archivo);
    }

    /**
     * Elimina un material o video del curso verificando la versión optimista.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param recursoId identificador del recurso a eliminar.
     * @param version versión esperada del recurso.
     */
    @Operation(summary = "Eliminar un material o video del curso con control de versión")
    @DeleteMapping("/{recursoId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID recursoId,
            @RequestParam long version) {
        servicio.eliminar(id(actor), cursoId, recursoId, version);
    }

    /**
     * Entrega un archivo privado del curso al docente propietario para descarga o previsualización segura.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param recursoId identificador del recurso adjunto.
     * @param disposicion modo de entrega admitido: {@code attachment} o {@code inline}.
     * @return respuesta HTTP 200 sin caché con el archivo y cabeceras de seguridad.
     * @throws IOException si falla la lectura de longitud del recurso.
     * @throws ResponseStatusException con estado 400 si {@code disposicion} no es válida.
     */
    @Operation(summary = "Descargar o previsualizar un archivo privado autorizado del curso")
    @GetMapping("/{recursoId}/archivo")
    public ResponseEntity<Resource> descargarArchivo(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID recursoId,
            @RequestParam(defaultValue = "attachment") String disposicion) throws IOException {
        if (!DISPOSICIONES.contains(disposicion)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Disposición de descarga inválida.");
        }
        var descarga = servicio.descargarArchivo(id(actor), cursoId, recursoId);
        ContentDisposition cd = ContentDisposition.builder(disposicion)
                .filename(descarga.nombreOriginal(), StandardCharsets.UTF_8)
                .build();
        long longitud = descarga.tamanoBytes() > 0 ? descarga.tamanoBytes() : descarga.recurso().contentLength();
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'; sandbox")
                .header(HttpHeaders.CONTENT_DISPOSITION, cd.toString())
                .contentType(MediaType.parseMediaType(descarga.mimeType()))
                .contentLength(longitud)
                .body(descarga.recurso());
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }

    private PageRequest pagina(int page, int size, String sort) {
        String[] partes = sort.split(",", -1);
        if (partes.length != 2 || !ORDENES_PERMITIDOS.contains(partes[0])
                || !Set.of("asc", "desc").contains(partes[1])) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        }
        return PageRequest.of(page, size, Sort.by(Sort.Direction.fromString(partes[1]), partes[0])
                .and(Sort.by("id")));
    }
}
