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

/**
 * Controlador REST del módulo docente para consultar y gestionar estudiantes inscritos en cursos propios.
 *
 * <p>Atiende las rutas bajo {@code /api/docente/estudiantes}, restringidas a usuarios con
 * autoridad {@code DOCENTE}, emitiendo respuestas con {@code Cache-Control: no-store} y delegando
 * control de propiedad del curso y métricas de desempeño en {@link EstudianteDocenteService}.
 */
@Tag(name = "Inscripciones e invitaciones")
@RestController
@Validated
@RequestMapping("/api/docente/estudiantes")
public class EstudianteDocenteController {
    private final EstudianteDocenteService servicio;

    public EstudianteDocenteController(EstudianteDocenteService servicio) {
        this.servicio = servicio;
    }

    /**
     * Lista paginadamente los estudiantes inscritos en los cursos del docente autenticado.
     *
     * @param actor docente autenticado.
     * @param q término opcional de búsqueda por nombre o correo.
     * @param cursoId filtro opcional por curso propio del docente.
     * @param estado filtro opcional por estado de inscripción.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @return respuesta HTTP 200 sin caché con la página de estudiantes y métricas de avance.
     */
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

    /**
     * Consulta el detalle de inscripción y desempeño de un estudiante dentro de un curso del docente.
     *
     * @param actor docente autenticado propietario del curso.
     * @param inscripcionId identificador de la inscripción del estudiante.
     * @return respuesta HTTP 200 sin caché con el detalle de la inscripción y progreso real.
     */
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

    /**
     * Actualiza el estado de una inscripción ({@code ACTIVA} o {@code CANCELADA}) en un curso propio.
     *
     * @param actor docente autenticado propietario del curso.
     * @param inscripcionId identificador de la inscripción a actualizar.
     * @param entrada estado destino validado.
     * @return respuesta HTTP 200 sin caché con el detalle actualizado de la inscripción.
     */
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
