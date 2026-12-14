package cl.anatomix.controller;

import cl.anatomix.dto.EstadoInscripcionIn;
import cl.anatomix.dto.EstudianteDetalleOut;
import cl.anatomix.dto.EstudiantesDocentePaginaOut;
import cl.anatomix.service.EstudianteDocenteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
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

/** Controlador REST docente para seguimiento académico y gestión de inscripciones en cursos propios. */
@Tag(name = "Inscripciones e invitaciones")
@RestController
@Validated
@RequestMapping("/api/docente/estudiantes")
public class EstudianteDocenteController {
    private final EstudianteDocenteService servicio;

    public EstudianteDocenteController(EstudianteDocenteService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Listar estudiantes inscritos en cursos propios con métricas de desempeño",
            description = "Requiere autoridad DOCENTE. Nunca expone apuntes privados ni cursos de otros docentes.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de estudiantes inscritos con progreso"),
            @ApiResponse(responseCode = "400", description = "Parámetros de filtro o paginación inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad DOCENTE o curso filtrado ajeno")
    })
    @GetMapping
    public ResponseEntity<EstudiantesDocentePaginaOut> listar(
            Principal actor,
            @Parameter(description = "Búsqueda por nombre o correo del estudiante") @RequestParam(required = false) String q,
            @Parameter(description = "Filtro por UUID de curso propio") @RequestParam(required = false) UUID cursoId,
            @Parameter(description = "Filtro por estado de inscripción (ACTIVA, CANCELADA)") @RequestParam(required = false) String estado,
            @Parameter(description = "Orden: nombre_asc, nombre_desc, recientes, fecha_limite") @RequestParam(required = false) String orden,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.listar(id(actor), q, cursoId, estado, orden, PageRequest.of(page, size)));
    }

    @Operation(summary = "Consultar detalle de inscripción y desempeño de un estudiante",
            description = "Requiere autoridad DOCENTE y propiedad del curso asociado a la inscripción.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Detalle de inscripción y métricas de progreso"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o inscripción de curso ajeno"),
            @ApiResponse(responseCode = "404", description = "Inscripción no encontrada")
    })
    @GetMapping("/{inscripcionId}")
    public ResponseEntity<EstudianteDetalleOut> detalle(Principal actor,
            @Parameter(description = "UUID de la inscripción") @PathVariable UUID inscripcionId) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.detalle(id(actor), inscripcionId));
    }

    @Operation(summary = "Cambiar estado de una inscripción en un curso propio",
            description = "Alterna el estado entre ACTIVA y CANCELADA. Requiere autoridad DOCENTE, propiedad del curso y CSRF.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Estado de inscripción actualizado"),
            @ApiResponse(responseCode = "400", description = "Estado inválido"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Inscripción no encontrada")
    })
    @PatchMapping("/{inscripcionId}/estado")
    public ResponseEntity<EstudianteDetalleOut> cambiarEstado(
            Principal actor,
            @Parameter(description = "UUID de la inscripción") @PathVariable UUID inscripcionId,
            @Valid @RequestBody EstadoInscripcionIn entrada) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.cambiarEstadoInscripcion(id(actor), inscripcionId, entrada));
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }
}
