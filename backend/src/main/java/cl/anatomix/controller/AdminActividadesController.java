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

@RestController
@RequestMapping("/api/admin/actividades")
@Validated
public class AdminActividadesController {
    private final AdminActividadService servicio;

    public AdminActividadesController(AdminActividadService servicio) {
        this.servicio = servicio;
    }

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

    @Operation(summary = "Crear una actividad educativa general en borrador")
    @PostMapping
    public ResponseEntity<ActividadOut> crear(Principal principal, @Valid @RequestBody ActividadIn entrada) {
        ActividadOut salida = servicio.crear(UUID.fromString(principal.getName()), entrada);
        return ResponseEntity.created(URI.create("/api/admin/actividades/" + salida.id())).body(salida);
    }

    @Operation(summary = "Consultar detalle de una actividad educativa general")
    @GetMapping("/{id}")
    public ActividadOut detalle(Principal principal, @PathVariable UUID id) {
        return servicio.detalle(UUID.fromString(principal.getName()), id);
    }

    @Operation(summary = "Editar una actividad educativa general en borrador sin intentos previos")
    @PutMapping("/{id}")
    public ActividadOut editar(Principal principal, @PathVariable UUID id, @Valid @RequestBody ActividadIn entrada) {
        return servicio.editar(UUID.fromString(principal.getName()), id, entrada);
    }

    @Operation(summary = "Ejecutar transición de estado autorizada (PUBLICAR, BORRADOR, ARCHIVAR, RESTAURAR)")
    @PatchMapping("/{id}/estado")
    public ActividadOut cambiarEstado(Principal principal, @PathVariable UUID id,
            @Valid @RequestBody AdminDtos.CambioEstadoRecursoIn entrada) {
        return servicio.cambiarEstado(UUID.fromString(principal.getName()), id, entrada.version(), entrada.accion());
    }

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
