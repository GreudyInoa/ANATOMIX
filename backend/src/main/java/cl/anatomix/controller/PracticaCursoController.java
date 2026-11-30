package cl.anatomix.controller;

import cl.anatomix.dto.ActividadDisponibleOut;
import cl.anatomix.dto.AsociarPracticasIn;
import cl.anatomix.dto.OrdenPracticaIn;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.PracticaCursoIn;
import cl.anatomix.dto.PracticaCursoOut;
import cl.anatomix.dto.ReordenarIdsIn;
import cl.anatomix.service.PracticaCursoService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.net.URI;
import java.security.Principal;
import java.util.List;
import java.util.Map;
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

/** Gestión docente de prácticas educativas dentro de un curso privado. */
@RestController
@Validated
@RequestMapping("/api/docente/cursos/{cursoId}/practicas")
public class PracticaCursoController {
    private static final Map<String, String> ORDENES_PRACTICAS = Map.of(
            "orden", "orden",
            "agregadoEn", "agregadoEn",
            "titulo", "actividad.titulo",
            "actualizadoEn", "actividad.actualizadoEn");
    private static final Set<String> ORDENES_DISPONIBLES = Set.of("actualizadoEn", "creadoEn", "titulo");

    private final PracticaCursoService servicio;

    public PracticaCursoController(PracticaCursoService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Listar y buscar prácticas asociadas al curso")
    @GetMapping
    public PageDto<PracticaCursoOut> listar(
            Principal actor,
            @PathVariable UUID cursoId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String tipo,
            @RequestParam(required = false) UUID modeloId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "orden,asc") String sort) {
        return servicio.listar(id(actor), cursoId, q, tipo, modeloId, paginaPracticas(page, size, sort));
    }

    @Operation(summary = "Listar actividades propias disponibles para añadir al curso")
    @GetMapping("/disponibles")
    public PageDto<ActividadDisponibleOut> disponibles(
            Principal actor,
            @PathVariable UUID cursoId,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String tipo,
            @RequestParam(required = false) UUID modeloId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "12") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return servicio.disponibles(id(actor), cursoId, q, tipo, modeloId, paginaDisponibles(page, size, sort));
    }

    @Operation(summary = "Consultar detalle completo docente de una práctica del curso")
    @GetMapping("/{actividadId}")
    public PracticaCursoOut detalle(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID actividadId) {
        return servicio.detalle(id(actor), cursoId, actividadId);
    }

    @Operation(summary = "Crear una práctica educativa y asociarla al curso")
    @PostMapping
    public ResponseEntity<PracticaCursoOut> crear(
            Principal actor,
            @PathVariable UUID cursoId,
            @Valid @RequestBody PracticaCursoIn entrada) {
        PracticaCursoOut salida = servicio.crear(id(actor), cursoId, entrada);
        return ResponseEntity.created(URI.create("/api/docente/cursos/" + cursoId + "/practicas/" + salida.id()))
                .body(salida);
    }

    @Operation(summary = "Asociar una o más actividades propias existentes al curso")
    @PostMapping("/asociar")
    @ResponseStatus(HttpStatus.CREATED)
    public List<PracticaCursoOut> asociar(
            Principal actor,
            @PathVariable UUID cursoId,
            @Valid @RequestBody AsociarPracticasIn entrada) {
        return servicio.asociarExistentes(id(actor), cursoId, entrada);
    }

    @Operation(summary = "Editar una práctica del curso con control de versión")
    @PutMapping("/{actividadId}")
    public PracticaCursoOut editar(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID actividadId,
            @Valid @RequestBody PracticaCursoIn entrada) {
        return servicio.editar(id(actor), cursoId, actividadId, entrada);
    }

    @Operation(summary = "Actualizar el orden de una práctica dentro del curso")
    @PatchMapping("/{actividadId}/orden")
    public PracticaCursoOut actualizarOrden(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID actividadId,
            @Valid @RequestBody OrdenPracticaIn entrada) {
        return servicio.actualizarOrden(id(actor), cursoId, actividadId, entrada);
    }

    @Operation(summary = "Persistir el orden completo de prácticas del curso sin duplicados")
    @PutMapping("/orden")
    public List<PracticaCursoOut> reordenar(
            Principal actor,
            @PathVariable UUID cursoId,
            @Valid @RequestBody ReordenarIdsIn entrada) {
        return servicio.reordenar(id(actor), cursoId, entrada);
    }

    @Operation(summary = "Retirar una práctica del curso sin eliminar la actividad")
    @DeleteMapping("/{actividadId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void retirar(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID actividadId) {
        servicio.retirarDelCurso(id(actor), cursoId, actividadId);
    }

    @Operation(summary = "Eliminar lógicamente una práctica exclusiva del curso")
    @DeleteMapping("/{actividadId}/eliminar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminarExclusiva(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID actividadId,
            @RequestParam long version) {
        servicio.eliminarExclusiva(id(actor), cursoId, actividadId, version);
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }

    private PageRequest paginaPracticas(int page, int size, String sort) {
        String[] partes = sort.split(",", -1);
        String campo = partes.length == 2 ? ORDENES_PRACTICAS.get(partes[0]) : null;
        if (campo == null || !Set.of("asc", "desc").contains(partes[1])) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        }
        return PageRequest.of(page, size, Sort.by(Sort.Direction.fromString(partes[1]), campo)
                .and(Sort.by("agregadoEn").ascending())
                .and(Sort.by("id").ascending()));
    }

    private PageRequest paginaDisponibles(int page, int size, String sort) {
        String[] partes = sort.split(",", -1);
        if (partes.length != 2 || !ORDENES_DISPONIBLES.contains(partes[0])
                || !Set.of("asc", "desc").contains(partes[1])) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        }
        return PageRequest.of(page, size, Sort.by(Sort.Direction.fromString(partes[1]), partes[0])
                .and(Sort.by("id").ascending()));
    }
}
