package cl.anatomix.controller;

import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaCrearIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaEditarIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaPublicarIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaAsignadaVersionIn;
import cl.anatomix.dto.FichaAsignadaDtos.FichaDocenteDetalleOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaDocenteResumenOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.service.FichaAsignadaService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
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
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Gestión docente de fichas educativas asignadas a nombre de estudiantes inscritos. */
@RestController
@Validated
@RequestMapping("/api/docente")
public class FichaAsignadaDocenteController {
    private static final Set<String> ORDENES_ACTIVAS = Set.of("actualizadoEn", "creadoEn", "titulo", "estado");
    private static final Set<String> ORDENES_ELIMINADAS = Set.of("eliminadoEn", "actualizadoEn", "creadoEn", "titulo");

    private final FichaAsignadaService servicio;

    public FichaAsignadaDocenteController(FichaAsignadaService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Listar fichas asignadas activas de un estudiante inscrito")
    @GetMapping("/estudiantes/{inscripcionId}/fichas")
    public ResponseEntity<PageDto<FichaDocenteResumenOut>> listarActivas(
            Principal actor,
            @PathVariable UUID inscripcionId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String estado,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.listarActivasPorInscripcion(
                        id(actor), inscripcionId, q, estado, pagina(page, size, sort, ORDENES_ACTIVAS, false)));
    }

    @Operation(summary = "Listar fichas asignadas eliminadas lógicamente para su recuperación")
    @GetMapping("/estudiantes/{inscripcionId}/fichas/papelera")
    public ResponseEntity<PageDto<FichaDocenteResumenOut>> listarEliminadas(
            Principal actor,
            @PathVariable UUID inscripcionId,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "eliminadoEn,desc") String sort) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.listarEliminadasPorInscripcion(
                        id(actor), inscripcionId, q, pagina(page, size, sort, ORDENES_ELIMINADAS, true)));
    }

    @Operation(summary = "Crear una ficha educativa a nombre de un estudiante inscrito en curso propio")
    @PostMapping("/estudiantes/{inscripcionId}/fichas")
    public ResponseEntity<FichaDocenteDetalleOut> crear(
            Principal actor,
            @PathVariable UUID inscripcionId,
            @Valid @RequestBody FichaAsignadaCrearIn entrada) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .cacheControl(CacheControl.noStore())
                .body(servicio.crear(id(actor), inscripcionId, entrada));
    }

    @Operation(summary = "Consultar detalle e historial de auditoría de una ficha asignada")
    @GetMapping("/fichas/{fichaId}")
    public ResponseEntity<FichaDocenteDetalleOut> detalle(
            Principal actor,
            @PathVariable UUID fichaId) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.detalleDocente(id(actor), fichaId));
    }

    @Operation(summary = "Editar título, contenido educativo o vinculación anatómica de una ficha")
    @PutMapping("/fichas/{fichaId}")
    public ResponseEntity<FichaDocenteDetalleOut> editar(
            Principal actor,
            @PathVariable UUID fichaId,
            @Valid @RequestBody FichaAsignadaEditarIn entrada) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.editar(id(actor), fichaId, entrada));
    }

    @Operation(summary = "Publicar o retirar a borrador una ficha asignada")
    @PatchMapping("/fichas/{fichaId}/publicacion")
    public ResponseEntity<FichaDocenteDetalleOut> cambiarPublicacion(
            Principal actor,
            @PathVariable UUID fichaId,
            @Valid @RequestBody FichaAsignadaPublicarIn entrada) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.cambiarPublicacion(id(actor), fichaId, entrada));
    }

    @Operation(summary = "Eliminar lógicamente una ficha asignada")
    @DeleteMapping("/fichas/{fichaId}")
    public ResponseEntity<Void> eliminar(
            Principal actor,
            @PathVariable UUID fichaId,
            @RequestParam(required = false) Long version) {
        servicio.eliminarLogicamente(id(actor), fichaId, version);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Restaurar una ficha eliminada lógicamente regresando a estado borrador")
    @PostMapping("/fichas/{fichaId}/restaurar")
    public ResponseEntity<FichaDocenteDetalleOut> restaurar(
            Principal actor,
            @PathVariable UUID fichaId,
            @Valid @RequestBody(required = false) FichaAsignadaVersionIn entrada) {
        Long version = entrada != null ? entrada.version() : null;
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.restaurarABorrador(id(actor), fichaId, version));
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }

    private PageRequest pagina(int page, int size, String sort, Set<String> permitidos, boolean nullsLastFecha) {
        String[] partes = sort.split(",", -1);
        if (partes.length != 2 || !permitidos.contains(partes[0])
                || !Set.of("asc", "desc").contains(partes[1])) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        }
        Sort.Order principal = new Sort.Order(Sort.Direction.fromString(partes[1]), partes[0]);
        if (nullsLastFecha && "eliminadoEn".equals(partes[0])) {
            principal = principal.nullsLast();
        }
        return PageRequest.of(page, size, Sort.by(principal, Sort.Order.asc("id")));
    }
}
