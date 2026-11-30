package cl.anatomix.controller;

import cl.anatomix.dto.ApunteIn;
import cl.anatomix.dto.ApunteOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.service.ApuntePersonalService;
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

@RestController
@Validated
@RequestMapping("/api/me/apuntes")
public class ApuntePersonalController {
    private static final Set<String> ORDENES_PERMITIDOS = Set.of("actualizadoEn", "creadoEn", "titulo");

    private final ApuntePersonalService servicio;

    public ApuntePersonalController(ApuntePersonalService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Listar y buscar apuntes personales del estudiante autenticado")
    @GetMapping
    public ResponseEntity<PageDto<ApunteOut>> listar(
            Principal actor,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String categoria,
            @RequestParam(defaultValue = "false") boolean eliminados,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "12") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.listar(id(actor), q, categoria, eliminados, pagina(page, size, sort)));
    }

    @Operation(summary = "Consultar un apunte personal propio")
    @GetMapping("/{id}")
    public ResponseEntity<ApunteOut> detalle(Principal actor, @PathVariable UUID id) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.detalle(id(actor), id));
    }

    @Operation(summary = "Crear un apunte personal privado")
    @PostMapping
    public ResponseEntity<ApunteOut> crear(Principal actor, @Valid @RequestBody ApunteIn entrada) {
        ApunteOut salida = servicio.crear(id(actor), entrada);
        return ResponseEntity.created(URI.create("/api/me/apuntes/" + salida.id()))
                .cacheControl(CacheControl.noStore())
                .body(salida);
    }

    @Operation(summary = "Editar un apunte personal propio con control de versión")
    @PutMapping("/{id}")
    public ResponseEntity<ApunteOut> editar(
            Principal actor,
            @PathVariable UUID id,
            @Valid @RequestBody ApunteIn entrada) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.editar(id(actor), id, entrada));
    }

    @Operation(summary = "Eliminar lógicamente un apunte personal propio")
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(
            Principal actor,
            @PathVariable UUID id,
            @RequestParam(required = false) Long version) {
        servicio.eliminar(id(actor), id, version);
    }

    @Operation(summary = "Restaurar un apunte personal eliminado lógicamente")
    @PostMapping("/{id}/restaurar")
    public ResponseEntity<ApunteOut> restaurar(
            Principal actor,
            @PathVariable UUID id,
            @RequestParam(required = false) Long version) {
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
