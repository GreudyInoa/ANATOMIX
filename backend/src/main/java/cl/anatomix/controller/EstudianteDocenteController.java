package cl.anatomix.controller;

import cl.anatomix.dto.EstadoInscripcionIn;
import cl.anatomix.dto.EstudianteDetalleOut;
import cl.anatomix.dto.EstudiantesDocentePaginaOut;
import cl.anatomix.service.EstudianteDocenteService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.security.Principal;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Consulta y gestión docente de estudiantes inscritos en cursos propios. */
@RestController
@Validated
@RequestMapping("/api/docente/estudiantes")
public class EstudianteDocenteController {
    private final EstudianteDocenteService servicio;

    public EstudianteDocenteController(EstudianteDocenteService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Listar estudiantes inscritos en los cursos propios con métricas reales")
    @GetMapping
    public ResponseEntity<EstudiantesDocentePaginaOut> listar(
            Principal actor,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) UUID cursoId,
            @RequestParam(required = false) String estado,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.listar(id(actor), q, cursoId, estado, PageRequest.of(page, size)));
    }

    @Operation(summary = "Consultar detalle real de la inscripción y desempeño de un estudiante en un curso propio")
    @GetMapping("/{inscripcionId}")
    public ResponseEntity<EstudianteDetalleOut> detalle(Principal actor, @PathVariable UUID inscripcionId) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.detalle(id(actor), inscripcionId));
    }

    @Operation(summary = "Cambiar el estado de una inscripción (ACTIVA o CANCELADA) dentro de un curso propio")
    @PatchMapping("/{inscripcionId}/estado")
    public ResponseEntity<EstudianteDetalleOut> cambiarEstado(
            Principal actor,
            @PathVariable UUID inscripcionId,
            @Valid @RequestBody EstadoInscripcionIn entrada) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.cambiarEstadoInscripcion(id(actor), inscripcionId, entrada));
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }
}
