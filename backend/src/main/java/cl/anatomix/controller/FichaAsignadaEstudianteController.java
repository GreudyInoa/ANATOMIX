package cl.anatomix.controller;

import cl.anatomix.dto.FichaAsignadaDtos.FichaEstudianteDetalleOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaEstudianteResumenOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.service.FichaAsignadaService;
import io.swagger.v3.oas.annotations.Operation;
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
    @Operation(summary = "Listar fichas educativas publicadas asignadas al estudiante autenticado en el curso")
    @GetMapping
    public ResponseEntity<PageDto<FichaEstudianteResumenOut>> listar(
            Principal actor,
            @PathVariable UUID cursoId,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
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
    @Operation(summary = "Consultar el contenido completo de una ficha publicada propia en el curso")
    @GetMapping("/{fichaId}")
    public ResponseEntity<FichaEstudianteDetalleOut> detalle(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID fichaId) {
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
