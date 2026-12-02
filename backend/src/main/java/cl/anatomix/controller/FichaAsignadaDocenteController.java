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

/**
 * Controlador REST del módulo docente para crear y gestionar fichas educativas asignadas a
 * estudiantes inscritos en cursos propios.
 *
 * <p>Opera bajo {@code /api/docente} con autoridad {@code DOCENTE}, respuestas {@code no-store}
 * y validación de criterios de ordenamiento permitidos. La distinción entre docente actor y
 * estudiante titular, el bloqueo optimista y la auditoría se aplican en {@link FichaAsignadaService}.
 */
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

    /**
     * Lista paginadamente las fichas asignadas activas de un estudiante inscrito en un curso propio.
     *
     * @param actor docente autenticado propietario del curso.
     * @param inscripcionId identificador de la inscripción del estudiante.
     * @param q término opcional de búsqueda textual.
     * @param estado filtro opcional por estado editorial ({@code BORRADOR} o {@code PUBLICADA}).
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio {@code campo,direccion} permitido ({@code actualizadoEn}, {@code creadoEn}, {@code titulo} o {@code estado}).
     * @return respuesta HTTP 200 sin caché con la página de fichas activas.
     * @throws ResponseStatusException con estado 400 si el criterio {@code sort} no está admitido.
     */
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

    /**
     * Lista paginadamente las fichas asignadas en papelera lógica para un estudiante inscrito.
     *
     * @param actor docente autenticado propietario del curso.
     * @param inscripcionId identificador de la inscripción del estudiante.
     * @param q término opcional de búsqueda textual.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio {@code campo,direccion} permitido ({@code eliminadoEn}, {@code actualizadoEn}, {@code creadoEn} o {@code titulo}).
     * @return respuesta HTTP 200 sin caché con la página de fichas eliminadas lógicamente.
     * @throws ResponseStatusException con estado 400 si el criterio {@code sort} no está admitido.
     */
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

    /**
     * Crea una ficha educativa asignada a nombre de un estudiante inscrito en un curso propio.
     *
     * @param actor docente autenticado creador de la ficha.
     * @param inscripcionId identificador de la inscripción del estudiante destinatario.
     * @param entrada contenido y metadatos validados de la ficha.
     * @return respuesta HTTP 201 sin caché con el detalle de la ficha creada.
     */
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

    /**
     * Consulta el detalle y el historial de auditoría de una ficha asignada del docente.
     *
     * @param actor docente autenticado propietario del curso.
     * @param fichaId identificador de la ficha asignada.
     * @return respuesta HTTP 200 sin caché con el detalle y la traza de auditoría.
     */
    @Operation(summary = "Consultar detalle e historial de auditoría de una ficha asignada")
    @GetMapping("/fichas/{fichaId}")
    public ResponseEntity<FichaDocenteDetalleOut> detalle(
            Principal actor,
            @PathVariable UUID fichaId) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.detalleDocente(id(actor), fichaId));
    }

    /**
     * Actualiza título, contenido educativo o vinculación anatómica de una ficha asignada.
     *
     * @param actor docente autenticado propietario del curso.
     * @param fichaId identificador de la ficha a editar.
     * @param entrada datos actualizados y versión esperada.
     * @return respuesta HTTP 200 sin caché con la ficha actualizada.
     */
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

    /**
     * Publica una ficha asignada para el estudiante titular o la retira nuevamente a borrador.
     *
     * @param actor docente autenticado propietario del curso.
     * @param fichaId identificador de la ficha asignada.
     * @param entrada versión esperada e indicador de publicación objetivo.
     * @return respuesta HTTP 200 sin caché con el estado de publicación actualizado.
     */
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

    /**
     * Aplica baja lógica a una ficha asignada perteneciente a un curso propio.
     *
     * @param actor docente autenticado propietario del curso.
     * @param fichaId identificador de la ficha a eliminar lógicamente.
     * @param version versión opcional para validación optimista de concurrencia.
     * @return respuesta HTTP 204 sin cuerpo.
     */
    @Operation(summary = "Eliminar lógicamente una ficha asignada")
    @DeleteMapping("/fichas/{fichaId}")
    public ResponseEntity<Void> eliminar(
            Principal actor,
            @PathVariable UUID fichaId,
            @RequestParam(required = false) Long version) {
        servicio.eliminarLogicamente(id(actor), fichaId, version);
        return ResponseEntity.noContent().build();
    }

    /**
     * Restaura una ficha eliminada lógicamente dejándola nuevamente en estado borrador.
     *
     * @param actor docente autenticado propietario del curso.
     * @param fichaId identificador de la ficha en papelera.
     * @param entrada carga útil opcional con la versión esperada para control optimista.
     * @return respuesta HTTP 200 sin caché con la ficha restaurada en borrador.
     */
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
