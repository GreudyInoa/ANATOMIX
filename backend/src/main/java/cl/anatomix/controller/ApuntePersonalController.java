package cl.anatomix.controller;

import cl.anatomix.dto.ApunteIn;
import cl.anatomix.dto.ApunteOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.service.ApuntePersonalService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.net.URI;
import java.security.Principal;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Controlador REST del módulo estudiantil para gestionar apuntes personales privados.
 *
 * <p>Expone las operaciones CRUD, baja lógica y restauración bajo {@code /api/me/apuntes} para
 * el usuario autenticado, emitiendo siempre {@code Cache-Control: no-store} para proteger el
 * contenido privado. Toda validación de propiedad, sanitización HTML y concurrencia recae en
 * {@link ApuntePersonalService}.
 */
@Tag(name = "Apuntes personales")
@RestController
@Validated
@RequestMapping("/api/me/apuntes")
public class ApuntePersonalController {
    private static final Set<String> ORDENES_PERMITIDOS = Set.of("actualizadoEn", "creadoEn", "titulo");

    private final ApuntePersonalService servicio;

    public ApuntePersonalController(ApuntePersonalService servicio) {
        this.servicio = servicio;
    }

    /**
     * Lista y filtra paginadamente los apuntes personales del usuario autenticado.
     *
     * @param actor usuario autenticado propietario de los apuntes.
     * @param q texto opcional de búsqueda.
     * @param categoria filtro opcional por categoría de apunte (incluye el marcador de apuntes sin categoría).
     * @param eliminados {@code true} para consultar la papelera de apuntes eliminados lógicamente; {@code false} para activos.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio de ordenamiento {@code campo,direccion} ({@code actualizadoEn}, {@code creadoEn} o {@code titulo}).
     * @return respuesta HTTP 200 sin caché con la página de apuntes propios.
     * @throws ResponseStatusException con estado 400 si el criterio {@code sort} no está admitido.
     */
    @Operation(summary = "Listar y buscar apuntes personales del usuario autenticado",
            description = "Solo devuelve apuntes propios con Cache-Control: no-store. Nunca expone apuntes privados a docentes u otros usuarios.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de apuntes personales propios"),
            @ApiResponse(responseCode = "400", description = "Parámetros de paginación o sort no admitidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa")
    })
    @GetMapping
    public ResponseEntity<PageDto<ApunteOut>> listar(
            Principal actor,
            @Parameter(description = "Texto de búsqueda por título o contenido") @RequestParam(required = false) String q,
            @Parameter(description = "Filtro de categoría anatómica (admite marcador de Sin categoría)") @RequestParam(required = false) String categoria,
            @Parameter(description = "Si es true lista la papelera personal de apuntes eliminados lógicamente") @RequestParam(defaultValue = "false") boolean eliminados,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "12") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: actualizadoEn, creadoEn o titulo con asc|desc") @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.listar(id(actor), q, categoria, eliminados, pagina(page, size, sort)));
    }

    /**
     * Obtiene el detalle de un apunte personal perteneciente al usuario autenticado.
     *
     * @param actor usuario autenticado propietario del apunte.
     * @param id identificador del apunte personal.
     * @return respuesta HTTP 200 sin caché con el detalle del apunte.
     */
    @Operation(summary = "Consultar un apunte personal propio",
            description = "Verifica titularidad estricta en servicio y devuelve contenido HTML sanitizado con Cache-Control: no-store.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Detalle del apunte propio"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "El apunte pertenece a otro usuario"),
            @ApiResponse(responseCode = "404", description = "Apunte no encontrado")
    })
    @GetMapping("/{id}")
    public ResponseEntity<ApunteOut> detalle(Principal actor, @Parameter(description = "UUID del apunte personal") @PathVariable UUID id) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.detalle(id(actor), id));
    }

    /**
     * Crea un nuevo apunte personal privado para el usuario autenticado.
     *
     * @param actor usuario autenticado que crea el apunte.
     * @param entrada datos validados del apunte.
     * @return respuesta HTTP 201 sin caché con cabecera {@code Location} y el apunte creado.
     */
    @Operation(summary = "Crear un apunte personal privado",
            description = "Categoría anatómica opcional (null equivale a Sin categoría). Sanitiza HTML con lista blanca en servidor.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Apunte creado con cabecera Location"),
            @ApiResponse(responseCode = "400", description = "Datos inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Token CSRF ausente o inválido")
    })
    @PostMapping
    public ResponseEntity<ApunteOut> crear(Principal actor, @Valid @RequestBody ApunteIn entrada) {
        ApunteOut salida = servicio.crear(id(actor), entrada);
        return ResponseEntity.created(URI.create("/api/me/apuntes/" + salida.id()))
                .cacheControl(CacheControl.noStore())
                .body(salida);
    }

    /**
     * Actualiza un apunte personal propio aplicando control optimista de versión.
     *
     * @param actor usuario autenticado propietario del apunte.
     * @param id identificador del apunte a editar.
     * @param entrada datos validados y versión esperada del apunte.
     * @return respuesta HTTP 200 sin caché con el apunte actualizado.
     */
    @Operation(summary = "Editar un apunte personal propio con control de versión",
            description = "Aplica sanitización HTML y validación optimista de versión (@Version).")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Apunte actualizado"),
            @ApiResponse(responseCode = "400", description = "Datos inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Token CSRF inválido o apunte ajeno"),
            @ApiResponse(responseCode = "404", description = "Apunte no encontrado"),
            @ApiResponse(responseCode = "409", description = "Conflicto de versión optimista o apunte eliminado")
    })
    @PutMapping("/{id}")
    public ResponseEntity<ApunteOut> editar(
            Principal actor,
            @Parameter(description = "UUID del apunte personal") @PathVariable UUID id,
            @Valid @RequestBody ApunteIn entrada) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.editar(id(actor), id, entrada));
    }

    /**
     * Aplica baja lógica a un apunte personal propio.
     *
     * @param actor usuario autenticado propietario del apunte.
     * @param id identificador del apunte a eliminar lógicamente.
     * @param version versión opcional para validación optimista de concurrencia.
     */
    @Operation(summary = "Eliminar lógicamente un apunte personal propio",
            description = "Envía el apunte a la papelera personal conservando recuperación posterior.")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Apunte enviado a papelera personal"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Token CSRF inválido o apunte ajeno"),
            @ApiResponse(responseCode = "404", description = "Apunte no encontrado"),
            @ApiResponse(responseCode = "409", description = "Conflicto de versión o estado")
    })
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(
            Principal actor,
            @Parameter(description = "UUID del apunte personal") @PathVariable UUID id,
            @Parameter(description = "Versión esperada opcional para control optimista") @RequestParam(required = false) Long version) {
        servicio.eliminar(id(actor), id, version);
    }

    /**
     * Restaura un apunte personal previamente eliminado de forma lógica.
     *
     * @param actor usuario autenticado propietario del apunte.
     * @param id identificador del apunte a restaurar.
     * @param version versión opcional para validación optimista de concurrencia.
     * @return respuesta HTTP 200 sin caché con el apunte restaurado.
     */
    @Operation(summary = "Restaurar un apunte personal eliminado lógicamente",
            description = "Recupera un apunte propio desde la papelera personal.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Apunte restaurado"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Token CSRF inválido o apunte ajeno"),
            @ApiResponse(responseCode = "404", description = "Apunte no encontrado"),
            @ApiResponse(responseCode = "409", description = "Conflicto de versión o apunte no eliminado")
    })
    @PostMapping("/{id}/restaurar")
    public ResponseEntity<ApunteOut> restaurar(
            Principal actor,
            @Parameter(description = "UUID del apunte personal") @PathVariable UUID id,
            @Parameter(description = "Versión esperada opcional para control optimista") @RequestParam(required = false) Long version) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.restaurar(id(actor), id, version));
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
