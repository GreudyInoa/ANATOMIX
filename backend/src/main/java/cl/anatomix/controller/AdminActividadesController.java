package cl.anatomix.controller;

import cl.anatomix.dto.ActividadIn;
import cl.anatomix.dto.ActividadOut;
import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import cl.anatomix.service.AdminActividadService;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Controlador REST del módulo administrativo para gestionar actividades educativas generales.
 *
 * <p>Expone la capa HTTP bajo {@code /api/admin/actividades}, protegida por la autoridad
 * {@code ADMIN} en {@code SeguridadHttp}, delegando validación de dominio, transiciones de
 * estado y auditoría en {@link AdminActividadService}.
 */
@Tag(name = "Administración")
@RestController
@RequestMapping("/api/admin/actividades")
@Validated
public class AdminActividadesController {
    private final AdminActividadService servicio;

    public AdminActividadesController(AdminActividadService servicio) {
        this.servicio = servicio;
    }

    /**
     * Lista paginadamente las actividades educativas generales administradas.
     *
     * @param principal usuario administrador autenticado.
     * @param q texto opcional de búsqueda por título o descripción.
     * @param estado filtro opcional de estado del recurso.
     * @param unidadId filtro opcional por unidad anatómica asociada.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio de ordenamiento {@code campo,direccion} admitido ({@code actualizadoEn}, {@code creadoEn} o {@code titulo}).
     * @return página de actividades administrativas coincidentes.
     * @throws ResponseStatusException con estado 400 si el parámetro {@code sort} no está permitido.
     */
    @Operation(summary = "Listar actividades educativas generales administradas",
            description = "Requiere autoridad ADMIN. Aísla actividades generales del catálogo respecto a cursos privados.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de actividades generales"),
            @ApiResponse(responseCode = "400", description = "Parámetros de paginación o sort no admitidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad ADMIN")
    })
    @GetMapping
    public PageDto<ActividadOut> listar(
            Principal principal,
            @Parameter(description = "Búsqueda por título o descripción") @RequestParam(required = false) String q,
            @Parameter(description = "Filtro por estado (BORRADOR, PUBLICADA, ARCHIVADA)") @RequestParam(required = false) String estado,
            @Parameter(description = "Filtro por UUID de unidad anatómica") @RequestParam(required = false) UUID unidadId,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: actualizadoEn, creadoEn o titulo con asc|desc") @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return servicio.listar(UUID.fromString(principal.getName()), q, estado, unidadId, pagina(page, size, sort));
    }

    /**
     * Crea una nueva actividad educativa general en estado borrador.
     *
     * @param principal usuario administrador autenticado.
     * @param entrada datos validados de la actividad y sus preguntas.
     * @return respuesta HTTP 201 con cabecera {@code Location} y la actividad creada.
     */
    @Operation(summary = "Crear actividad educativa general en borrador")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Actividad general creada en BORRADOR"),
            @ApiResponse(responseCode = "400", description = "Datos o preguntas inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad ADMIN o CSRF inválido"),
            @ApiResponse(responseCode = "409", description = "Ya existe una actividad general activa con ese título")
    })
    @PostMapping
    public ResponseEntity<ActividadOut> crear(Principal principal, @Valid @RequestBody ActividadIn entrada) {
        ActividadOut salida = servicio.crear(UUID.fromString(principal.getName()), entrada);
        return ResponseEntity.created(URI.create("/api/admin/actividades/" + salida.id())).body(salida);
    }

    /**
     * Consulta el detalle completo de una actividad educativa general.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador de la actividad educativa.
     * @return detalle de la actividad solicitada.
     */
    @Operation(summary = "Consultar detalle de una actividad educativa general")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Detalle completo de la actividad general"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad ADMIN"),
            @ApiResponse(responseCode = "404", description = "Actividad general no encontrada")
    })
    @GetMapping("/{id}")
    public ActividadOut detalle(Principal principal,
            @Parameter(description = "UUID de la actividad general") @PathVariable UUID id) {
        return servicio.detalle(UUID.fromString(principal.getName()), id);
    }

    /**
     * Actualiza una actividad educativa general editable en borrador.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador de la actividad a editar.
     * @param entrada nuevos datos validados de la actividad.
     * @return actividad actualizada.
     */
    @Operation(summary = "Editar una actividad general en borrador sin intentos previos")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Actividad general actualizada"),
            @ApiResponse(responseCode = "400", description = "Datos o preguntas inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad ADMIN o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Actividad general no encontrada"),
            @ApiResponse(responseCode = "409", description = "Actividad no en borrador, con intentos previos, título duplicado o versión obsoleta")
    })
    @PutMapping("/{id}")
    public ActividadOut editar(Principal principal,
            @Parameter(description = "UUID de la actividad general") @PathVariable UUID id,
            @Valid @RequestBody ActividadIn entrada) {
        return servicio.editar(UUID.fromString(principal.getName()), id, entrada);
    }

    /**
     * Ejecuta una transición de estado sobre una actividad educativa general con control de versión.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador de la actividad educativa.
     * @param entrada versión esperada y acción de transición ({@code PUBLICAR}, {@code BORRADOR}, {@code ARCHIVAR} o {@code RESTAURAR}).
     * @return actividad resultante tras aplicar la transición.
     */
    @Operation(summary = "Ejecutar transición de estado (PUBLICAR, BORRADOR, ARCHIVAR, RESTAURAR)")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Transición de estado aplicada y auditada"),
            @ApiResponse(responseCode = "400", description = "Acción o versión inválidas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad ADMIN o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Actividad general no encontrada"),
            @ApiResponse(responseCode = "409", description = "Transición inválida, sin preguntas válidas o versión obsoleta")
    })
    @PatchMapping("/{id}/estado")
    public ActividadOut cambiarEstado(Principal principal,
            @Parameter(description = "UUID de la actividad general") @PathVariable UUID id,
            @Valid @RequestBody AdminDtos.CambioEstadoRecursoIn entrada) {
        return servicio.cambiarEstado(UUID.fromString(principal.getName()), id, entrada.version(), entrada.accion());
    }

    /**
     * Envía una actividad educativa general a la papelera administrativa mediante baja lógica.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador de la actividad a dar de baja.
     */
    @Operation(summary = "Enviar actividad general a papelera administrativa (baja lógica)")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Actividad enviada a papelera administrativa"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad ADMIN o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Actividad general no encontrada")
    })
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(Principal principal,
            @Parameter(description = "UUID de la actividad general") @PathVariable UUID id) {
        servicio.eliminar(UUID.fromString(principal.getName()), id);
    }

    private PageRequest pagina(int page, int size, String sort) {
        String[] partes = sort.split(",", -1);
        if (partes.length != 2 || !Set.of("actualizadoEn", "creadoEn", "titulo").contains(partes[0])
                || !Set.of("asc", "desc").contains(partes[1])) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        }
        return PageRequest.of(page, size, Sort.by(Sort.Direction.fromString(partes[1]), partes[0]));
    }
}
