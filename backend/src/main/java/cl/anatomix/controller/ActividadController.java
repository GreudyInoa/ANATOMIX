package cl.anatomix.controller;

import cl.anatomix.dto.*;
import cl.anatomix.service.ActividadService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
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
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Rutas del CRUD docente y de la entrega autenticada de la actividad del ojo. */
@RestController
@Validated
public class ActividadController {
    private final ActividadService servicio;
    public ActividadController(ActividadService servicio) { this.servicio = servicio; }

    public record PublicacionIn(@NotNull Long version, @NotNull Boolean publicada) {}

    @Operation(summary = "Listar actividades propias")
    @GetMapping("/api/docente/actividades")
    public PageDto<ActividadOut> propias(Principal actor, @RequestParam(required = false) String q,
            @RequestParam(required = false) String estado, @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return servicio.propias(id(actor), q, estado, pagina(page, size, sort));
    }

    @Operation(summary = "Crear un borrador docente")
    @PostMapping("/api/docente/actividades")
    public ResponseEntity<ActividadOut> crear(Principal actor, @Valid @RequestBody ActividadIn entrada) {
        ActividadOut salida = servicio.crear(id(actor), entrada);
        return ResponseEntity.created(URI.create("/api/docente/actividades/" + salida.id())).body(salida);
    }

    @GetMapping("/api/docente/actividades/{id}")
    public ActividadOut detalleDocente(Principal actor, @PathVariable UUID id) {
        return servicio.detalleDocente(id(actor), id);
    }

    @PutMapping("/api/docente/actividades/{id}")
    public ActividadOut editar(Principal actor, @PathVariable UUID id, @Valid @RequestBody ActividadIn entrada) {
        return servicio.editar(id(actor), id, entrada);
    }

    @DeleteMapping("/api/docente/actividades/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(Principal actor, @PathVariable UUID id) { servicio.eliminar(id(actor), id); }

    @PatchMapping("/api/docente/actividades/{id}/publicacion")
    public ActividadOut publicar(Principal actor, @PathVariable UUID id, @Valid @RequestBody PublicacionIn entrada) {
        return servicio.publicar(id(actor), id, entrada.version(), entrada.publicada());
    }

    @GetMapping("/api/actividades/publicadas")
    public PageDto<ActividadOut> publicadas(@RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return servicio.publicadas(q, pagina(page, size, sort));
    }

    @GetMapping("/api/actividades/{id}")
    public ActividadOut detalle(@PathVariable UUID id) { return servicio.detallePublico(id); }

    @PostMapping("/api/actividades/{id}/intentos")
    public ResponseEntity<IntentoActividadOut> responder(Principal actor, @PathVariable UUID id,
            @Valid @RequestBody IntentoActividadIn entrada) {
        IntentoActividadOut salida = servicio.responder(id(actor), id, entrada);
        return ResponseEntity.created(URI.create("/api/actividades/" + id + "/intentos/" + salida.id()))
                .body(salida);
    }

    private UUID id(Principal actor) { return UUID.fromString(actor.getName()); }
    private PageRequest pagina(int page, int size, String sort) {
        String[] partes = sort.split(",", -1);
        if (partes.length != 2 || !Set.of("actualizadoEn", "creadoEn", "titulo").contains(partes[0])
                || !Set.of("asc", "desc").contains(partes[1]))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        return PageRequest.of(page, size, Sort.by(Sort.Direction.fromString(partes[1]), partes[0]));
    }
}
