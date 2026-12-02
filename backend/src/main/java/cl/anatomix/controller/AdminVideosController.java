package cl.anatomix.controller;

import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import cl.anatomix.service.AdminVideoService;
import io.swagger.v3.oas.annotations.Operation;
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
    @Operation(summary = "Listar videos educativos generales")
    @GetMapping("/api/admin/videos")
    public PageDto<AdminDtos.VideoOut> listar(
            Principal principal,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String estado,
            @RequestParam(required = false) UUID unidadId,
            @RequestParam(required = false) UUID estructuraId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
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
    @Operation(summary = "Crear un video educativo general con enlace YouTube autorizado")
    @PostMapping("/api/admin/videos")
    public ResponseEntity<AdminDtos.VideoOut> crear(Principal principal, @Valid @RequestBody AdminDtos.VideoIn entrada) {
        AdminDtos.VideoOut salida = servicio.crear(UUID.fromString(principal.getName()), entrada);
        return ResponseEntity.created(URI.create("/api/admin/videos/" + salida.id())).body(salida);
    }

    /**
     * Consulta el detalle de un video educativo general.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador del video educativo.
     * @return detalle del video solicitado.
     */
    @Operation(summary = "Consultar detalle de un video educativo general")
    @GetMapping("/api/admin/videos/{id}")
    public AdminDtos.VideoOut detalle(Principal principal, @PathVariable UUID id) {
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
    @Operation(summary = "Editar un video educativo general")
    @PutMapping("/api/admin/videos/{id}")
    public AdminDtos.VideoOut editar(Principal principal, @PathVariable UUID id,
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
    @Operation(summary = "Cambiar estado de publicación o archivo de un video educativo")
    @PatchMapping("/api/admin/videos/{id}/estado")
    public AdminDtos.VideoOut cambiarEstado(Principal principal, @PathVariable UUID id,
            @Valid @RequestBody AdminDtos.CambioEstadoRecursoIn entrada) {
        return servicio.cambiarEstado(UUID.fromString(principal.getName()), id, entrada.version(), entrada.accion());
    }

    /**
     * Envía un video educativo general a la papelera administrativa mediante baja lógica.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador del video a dar de baja.
     */
    @Operation(summary = "Enviar video educativo a papelera administrativa")
    @DeleteMapping("/api/admin/videos/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(Principal principal, @PathVariable UUID id) {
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
    @Operation(summary = "Consultar videos educativos publicados por unidad o estructura para consumo autenticado")
    @GetMapping("/api/videos/publicados")
    public PageDto<AdminDtos.VideoOut> publicados(
            Principal principal,
            @RequestParam(required = false) UUID unidadId,
            @RequestParam(required = false) UUID estructuraId,
            @RequestParam(required = false) String estructuraMeshKey,
            @RequestParam(defaultValue = "false") boolean soloGenerales,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "12") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return servicio.listarPublicados(
                UUID.fromString(principal.getName()),
                unidadId,
                estructuraId,
                estructuraMeshKey,
                soloGenerales,
                q,
                pagina(page, size, sort));
    }

    private PageRequest pagina(int page, int size, String sort) {
        String[] partes = sort.split(",", -1);
        if (partes.length != 2 || !Set.of("actualizadoEn", "creadoEn", "titulo").contains(partes[0])
                || !Set.of("asc", "desc").contains(partes[1])) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        }
        return PageRequest.of(page, size, Sort.by(
                new Sort.Order(Sort.Direction.fromString(partes[1]), partes[0]),
                Sort.Order.asc("id")));
    }
}
