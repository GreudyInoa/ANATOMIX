package cl.anatomix.controller;

import cl.anatomix.dto.ActividadIn;
import cl.anatomix.dto.ActividadOut;
import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import cl.anatomix.service.AdminActividadService;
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
    @Operation(summary = "Listar actividades educativas generales administradas")
    @GetMapping
    public PageDto<ActividadOut> listar(
            Principal principal,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String estado,
            @RequestParam(required = false) UUID unidadId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return servicio.listar(UUID.fromString(principal.getName()), q, estado, unidadId, pagina(page, size, sort));
    }

    /**
     * Crea una nueva actividad educativa general en estado borrador.
     *
     * @param principal usuario administrador autenticado.
     * @param entrada datos validados de la actividad y sus preguntas.
     * @return respuesta HTTP 201 con cabecera {@code Location} y la actividad creada.
     */
    @Operation(summary = "Crear una actividad educativa general en borrador")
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
    @GetMapping("/{id}")
    public ActividadOut detalle(Principal principal, @PathVariable UUID id) {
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
    @Operation(summary = "Editar una actividad educativa general en borrador sin intentos previos")
    @PutMapping("/{id}")
    public ActividadOut editar(Principal principal, @PathVariable UUID id, @Valid @RequestBody ActividadIn entrada) {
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
    @Operation(summary = "Ejecutar transición de estado autorizada (PUBLICAR, BORRADOR, ARCHIVAR, RESTAURAR)")
    @PatchMapping("/{id}/estado")
    public ActividadOut cambiarEstado(Principal principal, @PathVariable UUID id,
            @Valid @RequestBody AdminDtos.CambioEstadoRecursoIn entrada) {
        return servicio.cambiarEstado(UUID.fromString(principal.getName()), id, entrada.version(), entrada.accion());
    }

    /**
     * Envía una actividad educativa general a la papelera administrativa mediante baja lógica.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador de la actividad a dar de baja.
     */
    @Operation(summary = "Enviar a papelera administrativa mediante baja lógica")
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(Principal principal, @PathVariable UUID id) {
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
