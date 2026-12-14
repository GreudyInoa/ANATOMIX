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

/** Controlador REST administrativo para la gestión de actividades educativas generales. */
@Tag(name = "Administración")
@RestController
@RequestMapping("/api/admin/actividades")
@Validated
public class AdminActividadesController {
    private final AdminActividadService servicio;

    public AdminActividadesController(AdminActividadService servicio) {
        this.servicio = servicio;
    }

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
            @Parameter(description = "Filtro por UUID de modelo anatómico publicado") @RequestParam(required = false) UUID modeloId,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: actualizadoEn, creadoEn o titulo con asc|desc") @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        if (modeloId != null) return servicio.listarPorModelo(UUID.fromString(principal.getName()), q, estado, modeloId, pagina(page, size, sort));
        return servicio.listar(UUID.fromString(principal.getName()), q, estado, unidadId, pagina(page, size, sort));
    }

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
        return PaginacionRest.crear(page, size, sort, Set.of("actualizadoEn", "creadoEn", "titulo"), false);
    }
}
