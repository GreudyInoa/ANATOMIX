package cl.anatomix.controller;

import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import cl.anatomix.service.AdminVideoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.net.URI;
import java.security.Principal;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.core.io.Resource;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Controlador REST para la gestión administrativa de videos educativos y su consulta autenticada.
 *
 * <p>Las operaciones bajo {@code /api/admin/videos} requieren autoridad {@code ADMIN}, mientras
 * que {@code GET /api/videos/publicados} admite cualquier usuario autenticado para alimentar el
 * explorador anatómico. Delega la lógica de negocio y validación de enlaces YouTube en
 * {@link AdminVideoService}.
 */
@RestController
@Validated
public class AdminVideosController {
    private final AdminVideoService servicio;

    public AdminVideosController(AdminVideoService servicio) {
        this.servicio = servicio;
    }

    /**
     * Lista paginadamente los videos educativos generales para el panel administrativo.
     *
     * @param principal usuario administrador autenticado.
     * @param q término opcional de búsqueda por título o descripción.
     * @param estado filtro opcional de estado editorial.
     * @param unidadId filtro opcional por unidad anatómica.
     * @param estructuraId filtro opcional por estructura anatómica.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio de ordenamiento {@code campo,direccion} ({@code actualizadoEn}, {@code creadoEn} o {@code titulo}).
     * @return página de videos educativos coincidentes.
     * @throws ResponseStatusException con estado 400 si el criterio {@code sort} no es válido.
     */
    @Operation(summary = "Listar videos educativos generales",
            description = "Requiere autoridad ADMIN.",
            tags = {"Administración"})
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de videos educativos generales"),
            @ApiResponse(responseCode = "400", description = "Parámetros de paginación o sort inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad ADMIN")
    })
    @GetMapping("/api/admin/videos")
    public PageDto<AdminDtos.VideoOut> listar(
            Principal principal,
            @Parameter(description = "Búsqueda por título o descripción") @RequestParam(required = false) String q,
            @Parameter(description = "Filtro por estado (BORRADOR, PUBLICADA, ARCHIVADA)") @RequestParam(required = false) String estado,
            @Parameter(description = "Filtro por UUID de unidad anatómica") @RequestParam(required = false) UUID unidadId,
            @Parameter(description = "Filtro por UUID de estructura anatómica") @RequestParam(required = false) UUID estructuraId,
            @Parameter(description = "Filtro por UUID de modelo anatómico publicado") @RequestParam(required = false) UUID modeloId,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: actualizadoEn, creadoEn o titulo con asc|desc") @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        if (modeloId != null) return servicio.listarPorModelo(UUID.fromString(principal.getName()), q, estado, modeloId, pagina(page, size, sort));
        return servicio.listar(
                UUID.fromString(principal.getName()), q, estado, unidadId, estructuraId, pagina(page, size, sort));
    }

    /**
     * Crea un nuevo video educativo general con enlace YouTube autorizado.
     *
     * @param principal usuario administrador autenticado.
     * @param entrada datos validados del video educativo.
     * @return respuesta HTTP 201 con cabecera {@code Location} y el video registrado.
     */
    @Operation(summary = "Crear video educativo general con enlace YouTube autorizado", tags = {"Administración"})
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Video educativo creado"),
            @ApiResponse(responseCode = "400", description = "Datos o URL de YouTube inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad ADMIN o CSRF inválido"),
            @ApiResponse(responseCode = "409", description = "Título o enlace de video duplicado")
    })
    @PostMapping("/api/admin/videos")
    public ResponseEntity<AdminDtos.VideoOut> crear(Principal principal, @Valid @RequestBody AdminDtos.VideoIn entrada) {
        AdminDtos.VideoOut salida = servicio.crear(UUID.fromString(principal.getName()), entrada);
        return ResponseEntity.created(URI.create("/api/admin/videos/" + salida.id())).body(salida);
    }

    @Operation(summary = "Crear video educativo local MP4", tags = {"Administración"})
    @PostMapping(value = "/api/admin/videos/local", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<AdminDtos.VideoOut> crearLocal(Principal principal,
            @Valid @RequestPart("datos") AdminDtos.VideoLocalIn datos,
            @RequestPart("archivo") MultipartFile archivo) {
        AdminDtos.VideoOut salida = servicio.crearLocal(UUID.fromString(principal.getName()), datos, archivo);
        return ResponseEntity.created(URI.create("/api/admin/videos/" + salida.id())).body(salida);
    }

    @Operation(summary = "Reemplazar archivo MP4 de un video educativo en borrador", tags = {"Administración"})
    @PutMapping(value = "/api/admin/videos/{id}/archivo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public AdminDtos.VideoOut reemplazarArchivo(Principal principal, @PathVariable UUID id,
            @RequestParam long version, @RequestPart("archivo") MultipartFile archivo) {
        return servicio.reemplazarArchivo(UUID.fromString(principal.getName()), id, version, archivo);
    }

    @Operation(summary = "Editar datos de un video local en borrador", tags = {"Administración"})
    @PutMapping("/api/admin/videos/{id}/local")
    public AdminDtos.VideoOut editarLocal(Principal principal, @PathVariable UUID id,
            @Valid @RequestBody AdminDtos.VideoLocalIn datos) {
        return servicio.editarLocal(UUID.fromString(principal.getName()), id, datos);
    }

    @Operation(summary = "Consultar archivo MP4 de un video educativo administrativo", tags = {"Administración"})
    @GetMapping("/api/admin/videos/{id}/archivo")
    public ResponseEntity<Resource> archivoAdmin(Principal principal, @PathVariable UUID id) {
        return respuestaArchivo(servicio.archivo(UUID.fromString(principal.getName()), id, true));
    }

    @Operation(summary = "Consultar miniatura de un video educativo administrativo", tags = {"Administración"})
    @GetMapping("/api/admin/videos/{id}/miniatura")
    public ResponseEntity<Resource> miniaturaAdmin(Principal principal, @PathVariable UUID id) {
        return respuestaMiniatura(servicio.miniatura(UUID.fromString(principal.getName()), id, true));
    }

    @Operation(summary = "Consultar miniatura de un video educativo publicado", tags = {"Catálogo anatómico"})
    @GetMapping("/api/videos/{id}/miniatura")
    public ResponseEntity<Resource> miniaturaPublicada(Principal principal, @PathVariable UUID id) {
        return respuestaMiniatura(servicio.miniatura(UUID.fromString(principal.getName()), id, false));
    }

    private ResponseEntity<Resource> respuestaMiniatura(Resource imagen) {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG)
                .header(HttpHeaders.CACHE_CONTROL, "private, max-age=3600")
                .header("X-Content-Type-Options", "nosniff").body(imagen);
    }

    @Operation(summary = "Consultar archivo MP4 de un video educativo publicado", tags = {"Catálogo anatómico"})
    @GetMapping("/api/videos/{id}/archivo")
    public ResponseEntity<Resource> archivoPublicado(Principal principal, @PathVariable UUID id) {
        return respuestaArchivo(servicio.archivo(UUID.fromString(principal.getName()), id, false));
    }

    private ResponseEntity<Resource> respuestaArchivo(Resource archivo) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("video/mp4"))
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .header("X-Content-Type-Options", "nosniff")
                .body(archivo);
    }

    /**
     * Consulta el detalle de un video educativo general.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador del video educativo.
     * @return detalle del video solicitado.
     */
    @Operation(summary = "Consultar detalle de un video educativo general", tags = {"Administración"})
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Detalle del video educativo"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad ADMIN"),
            @ApiResponse(responseCode = "404", description = "Video no encontrado")
    })
    @GetMapping("/api/admin/videos/{id}")
    public AdminDtos.VideoOut detalle(Principal principal,
            @Parameter(description = "UUID del video educativo") @PathVariable UUID id) {
        return servicio.detalle(UUID.fromString(principal.getName()), id);
    }

    /**
     * Actualiza los datos de un video educativo general existente.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador del video a modificar.
     * @param entrada nuevos datos validados del video.
     * @return video educativo actualizado.
     */
    @Operation(summary = "Editar un video educativo general", tags = {"Administración"})
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Video actualizado"),
            @ApiResponse(responseCode = "400", description = "Datos o URL de YouTube inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad ADMIN o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Video no encontrado"),
            @ApiResponse(responseCode = "409", description = "Título/enlace duplicado o conflicto de versión")
    })
    @PutMapping("/api/admin/videos/{id}")
    public AdminDtos.VideoOut editar(Principal principal,
            @Parameter(description = "UUID del video educativo") @PathVariable UUID id,
            @Valid @RequestBody AdminDtos.VideoIn entrada) {
        return servicio.editar(UUID.fromString(principal.getName()), id, entrada);
    }

    /**
     * Ejecuta una transición de estado editorial sobre un video educativo usando control optimista de versión.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador del video educativo.
     * @param entrada versión esperada y acción de cambio de estado.
     * @return video educativo con su nuevo estado.
     */
    @Operation(summary = "Cambiar estado editorial de un video educativo", tags = {"Administración"})
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Estado del video actualizado y auditado"),
            @ApiResponse(responseCode = "400", description = "Acción o versión inválidas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad ADMIN o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Video no encontrado"),
            @ApiResponse(responseCode = "409", description = "Transición inválida o versión obsoleta")
    })
    @PatchMapping("/api/admin/videos/{id}/estado")
    public AdminDtos.VideoOut cambiarEstado(Principal principal,
            @Parameter(description = "UUID del video educativo") @PathVariable UUID id,
            @Valid @RequestBody AdminDtos.CambioEstadoRecursoIn entrada) {
        return servicio.cambiarEstado(UUID.fromString(principal.getName()), id, entrada.version(), entrada.accion());
    }

    /**
     * Envía un video educativo general a la papelera administrativa mediante baja lógica.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador del video a dar de baja.
     */
    @Operation(summary = "Enviar video educativo a papelera administrativa (baja lógica)", tags = {"Administración"})
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Video enviado a papelera administrativa"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad ADMIN o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Video no encontrado")
    })
    @DeleteMapping("/api/admin/videos/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(Principal principal,
            @Parameter(description = "UUID del video educativo") @PathVariable UUID id) {
        servicio.eliminar(UUID.fromString(principal.getName()), id);
    }

    /**
     * Consulta paginadamente los videos educativos publicados disponibles para usuarios autenticados.
     *
     * @param principal usuario autenticado que realiza la consulta.
     * @param unidadId filtro opcional por unidad anatómica.
     * @param estructuraId filtro opcional por identificador de estructura anatómica.
     * @param estructuraMeshKey filtro opcional por clave de malla 3D de la estructura.
     * @param soloGenerales si es {@code true}, restringe el resultado a videos sin estructura específica.
     * @param q término opcional de búsqueda textual.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio de ordenamiento {@code campo,direccion} con desempate determinista por {@code id}.
     * @return página de videos publicados coincidentes.
     * @throws ResponseStatusException con estado 400 si el criterio {@code sort} no es válido.
     */
    @Operation(summary = "Consultar videos educativos publicados por unidad o estructura",
            description = "Requiere sesión autenticada. Alimenta el explorador 3D con paginación real en PostgreSQL.",
            tags = {"Catálogo anatómico"})
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de videos educativos publicados"),
            @ApiResponse(responseCode = "400", description = "Parámetros de filtro, paginación o sort inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa")
    })
    @GetMapping("/api/videos/publicados")
    public PageDto<AdminDtos.VideoOut> publicados(
            Principal principal,
            @Parameter(description = "Filtro por UUID de unidad anatómica") @RequestParam(required = false) UUID unidadId,
            @Parameter(description = "Filtro por UUID de modelo anatómico") @RequestParam(required = false) UUID modeloId,
            @Parameter(description = "Filtro por UUID de estructura anatómica") @RequestParam(required = false) UUID estructuraId,
            @Parameter(description = "Filtro por meshKey 3D de la estructura (ej. cornea, retina)") @RequestParam(required = false) String estructuraMeshKey,
            @Parameter(description = "Si es true devuelve solo videos generales sin estructura específica") @RequestParam(defaultValue = "false") boolean soloGenerales,
            @Parameter(description = "Búsqueda por título o descripción") @RequestParam(required = false) String q,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "12") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: actualizadoEn, creadoEn o titulo con asc|desc") @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return servicio.listarPublicados(
                UUID.fromString(principal.getName()),
                unidadId,
                modeloId,
                estructuraId,
                estructuraMeshKey,
                soloGenerales,
                q,
                pagina(page, size, sort));
    }

    private PageRequest pagina(int page, int size, String sort) {
        return PaginacionRest.crear(page, size, sort, Set.of("actualizadoEn", "creadoEn", "titulo"), true);
    }
}
