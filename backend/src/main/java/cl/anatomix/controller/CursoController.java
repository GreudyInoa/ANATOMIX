package cl.anatomix.controller;

import cl.anatomix.dto.CursoIn;
import cl.anatomix.dto.CursoOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.service.CursoService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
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

/** CRUD de cursos del docente autenticado con papelera y restauración. */
@RestController
@Validated
@RequestMapping("/api/docente/cursos")
public class CursoController {
    private final CursoService servicio;

    public CursoController(CursoService servicio) { this.servicio = servicio; }

    public record EstadoIn(@NotNull Long version, @NotNull String estado) {}
    public record VersionIn(@NotNull Long version) {}

    @Operation(summary = "Listar cursos propios activos")
    @GetMapping
    public PageDto<CursoOut> propios(Principal actor, @RequestParam(required = false) String q,
            @RequestParam(required = false) String estado, @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return servicio.propios(id(actor), q, estado, pagina(page, size, sort));
    }

    @Operation(summary = "Listar la papelera de cursos")
    @GetMapping("/papelera")
    public PageDto<CursoOut> papelera(Principal actor, @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "eliminadoEn,desc") String sort) {
        return servicio.papelera(id(actor), q, pagina(page, size, sort));
    }

    @Operation(summary = "Crear un curso en borrador")
    @PostMapping
    public ResponseEntity<CursoOut> crear(Principal actor, @Valid @RequestBody CursoIn entrada) {
        CursoOut salida = servicio.crear(id(actor), entrada);
        return ResponseEntity.created(URI.create("/api/docente/cursos/" + salida.id())).body(salida);
    }

    @GetMapping("/{id}")
    public CursoOut detalle(Principal actor, @PathVariable UUID id) { return servicio.detalle(id(actor), id); }

    @PutMapping("/{id}")
    public CursoOut editar(Principal actor, @PathVariable UUID id, @Valid @RequestBody CursoIn entrada) {
        return servicio.editar(id(actor), id, entrada);
    }

    @PatchMapping("/{id}/estado")
    public CursoOut estado(Principal actor, @PathVariable UUID id, @Valid @RequestBody EstadoIn entrada) {
        return servicio.cambiarEstado(id(actor), id, entrada.version(), entrada.estado());
    }

    @Operation(summary = "Enviar un curso a la papelera (baja lógica)")
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(Principal actor, @PathVariable UUID id, @RequestParam long version) {
        servicio.eliminar(id(actor), id, version);
    }

    @Operation(summary = "Restaurar un curso de la papelera como borrador")
    @PostMapping("/{id}/restaurar")
    public CursoOut restaurar(Principal actor, @PathVariable UUID id, @Valid @RequestBody VersionIn entrada) {
        return servicio.restaurar(id(actor), id, entrada.version());
    }

    private UUID id(Principal actor) { return UUID.fromString(actor.getName()); }

    private PageRequest pagina(int page, int size, String sort) {
        String[] partes = sort.split(",", -1);
        if (partes.length != 2 || !Set.of("actualizadoEn", "creadoEn", "nombre", "eliminadoEn").contains(partes[0])
                || !Set.of("asc", "desc").contains(partes[1])) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        }
        return PageRequest.of(page, size, Sort.by(Sort.Direction.fromString(partes[1]), partes[0]));
    }
}
