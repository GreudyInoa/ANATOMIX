package cl.anatomix.controller;

import cl.anatomix.dto.FichaAsignadaDtos.FichaEstudianteDetalleOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaEstudianteResumenOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.service.FichaAsignadaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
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
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Controlador REST del módulo estudiantil para consultar en solo lectura las fichas educativas
 * publicadas dirigidas al estudiante autenticado dentro de un curso inscrito.
 *
 * <p>Atiende {@code /api/me/cursos/{cursoId}/fichas} con respuestas {@code no-store} y delega la
 * verificación de inscripción activa y titularidad de la ficha en {@link FichaAsignadaService}.
 */
@Tag(name = "Fichas asignadas")
@RestController
@Validated
@RequestMapping("/api/me/cursos/{cursoId}/fichas")
public class FichaAsignadaEstudianteController {
    private static final Set<String> ORDENES_PERMITIDOS = Set.of("actualizadoEn", "creadoEn", "titulo");

    private final FichaAsignadaService servicio;

    public FichaAsignadaEstudianteController(FichaAsignadaService servicio) {
        this.servicio = servicio;
    }

    /**
     * Lista paginadamente las fichas educativas publicadas asignadas al estudiante en el curso.
     *
     * @param actor usuario autenticado titular de las fichas.
     * @param cursoId identificador del curso inscrito.
     * @param q término opcional de búsqueda textual.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio {@code campo,direccion} permitido ({@code actualizadoEn}, {@code creadoEn} o {@code titulo}).
     * @return respuesta HTTP 200 sin caché con la página de fichas publicadas.
     * @throws ResponseStatusException con estado 400 si el criterio {@code sort} no está admitido.
     */
    @Operation(summary = "Listar fichas educativas publicadas asignadas al estudiante",
            description = "Requiere inscripción ACTIVA en curso PUBLICADO. Solo expone fichas PUBLICADA dirigidas al titular en sesión.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de fichas publicadas propias"),
            @ApiResponse(responseCode = "400", description = "Parámetros de paginación o sort no admitidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa en el curso")
    })
    @GetMapping
    public ResponseEntity<PageDto<FichaEstudianteResumenOut>> listar(
            Principal actor,
            @Parameter(description = "UUID del curso inscrito") @PathVariable UUID cursoId,
            @Parameter(description = "Búsqueda textual por título") @RequestParam(required = false) String q,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: actualizadoEn, creadoEn o titulo con asc|desc") @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.listarPublicadasEstudiante(
                        UUID.fromString(actor.getName()), cursoId, q, pagina(page, size, sort)));
    }

    /**
     * Consulta el contenido completo de una ficha publicada dirigida al estudiante en el curso.
     *
     * @param actor usuario autenticado titular de la ficha.
     * @param cursoId identificador del curso inscrito.
     * @param fichaId identificador de la ficha publicada.
     * @return respuesta HTTP 200 sin caché con el contenido de la ficha.
     */
    @Operation(summary = "Consultar contenido de una ficha publicada propia",
            description = "Solo lectura. Devuelve 403 si pertenece a otro estudiante y 404 si está en BORRADOR o ELIMINADA.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Detalle completo de la ficha publicada"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa o ficha asignada a otro estudiante"),
            @ApiResponse(responseCode = "404", description = "Ficha no encontrada o no publicada")
    })
    @GetMapping("/{fichaId}")
    public ResponseEntity<FichaEstudianteDetalleOut> detalle(
            Principal actor,
            @Parameter(description = "UUID del curso inscrito") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la ficha publicada") @PathVariable UUID fichaId) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.detallePublicadaEstudiante(UUID.fromString(actor.getName()), cursoId, fichaId));
    }

    private PageRequest pagina(int page, int size, String sort) {
        String[] partes = sort.split(",", -1);
        if (partes.length != 2 || !ORDENES_PERMITIDOS.contains(partes[0])
                || !Set.of("asc", "desc").contains(partes[1])) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        }
        return PageRequest.of(page, size, Sort.by(
                new Sort.Order(Sort.Direction.fromString(partes[1]), partes[0]),
                Sort.Order.asc("id")));
    }
}
