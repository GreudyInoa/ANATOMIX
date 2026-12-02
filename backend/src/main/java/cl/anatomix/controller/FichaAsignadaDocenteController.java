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
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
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
@Tag(name = "Fichas asignadas")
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
    @Operation(summary = "Listar fichas asignadas activas de un estudiante inscrito",
            description = "Requiere autoridad DOCENTE y propiedad del curso de la inscripción. Nunca abre apuntes privados del estudiante.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de fichas activas (BORRADOR y PUBLICADA)"),
            @ApiResponse(responseCode = "400", description = "Parámetros de paginación o sort no admitidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o inscripción de curso ajeno"),
            @ApiResponse(responseCode = "404", description = "Inscripción no encontrada")
    })
    @GetMapping("/estudiantes/{inscripcionId}/fichas")
    public ResponseEntity<PageDto<FichaDocenteResumenOut>> listarActivas(
            Principal actor,
            @Parameter(description = "UUID de la inscripción del estudiante") @PathVariable UUID inscripcionId,
            @Parameter(description = "Búsqueda textual por título") @RequestParam(required = false) String q,
            @Parameter(description = "Filtro por estado (BORRADOR, PUBLICADA)") @RequestParam(required = false) String estado,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: actualizadoEn, creadoEn, titulo o estado con asc|desc") @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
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
    @Operation(summary = "Listar fichas asignadas eliminadas lógicamente para recuperación",
            description = "Papelera exclusiva de fichas asignadas (ELIMINADA), independiente de la papelera de cursos D18.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de fichas en papelera"),
            @ApiResponse(responseCode = "400", description = "Parámetros de paginación o sort no admitidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o inscripción de curso ajeno"),
            @ApiResponse(responseCode = "404", description = "Inscripción no encontrada")
    })
    @GetMapping("/estudiantes/{inscripcionId}/fichas/papelera")
    public ResponseEntity<PageDto<FichaDocenteResumenOut>> listarEliminadas(
            Principal actor,
            @Parameter(description = "UUID de la inscripción del estudiante") @PathVariable UUID inscripcionId,
            @Parameter(description = "Búsqueda textual en papelera") @RequestParam(required = false) String q,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: eliminadoEn, actualizadoEn, creadoEn o titulo con asc|desc") @RequestParam(defaultValue = "eliminadoEn,desc") String sort) {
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
    @Operation(summary = "Crear una ficha educativa asignada a un estudiante inscrito",
            description = "Separa docente actor de estudiante titular, sanitiza HTML en servidor y registra auditoría CREADA.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Ficha asignada creada"),
            @ApiResponse(responseCode = "400", description = "Contenido educativo o metadatos inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Inscripción no encontrada"),
            @ApiResponse(responseCode = "409", description = "Inscripción inactiva o estado incompatible")
    })
    @PostMapping("/estudiantes/{inscripcionId}/fichas")
    public ResponseEntity<FichaDocenteDetalleOut> crear(
            Principal actor,
            @Parameter(description = "UUID de la inscripción activa del estudiante") @PathVariable UUID inscripcionId,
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
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Detalle sanitizado e historial de auditoría"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o ficha de curso ajeno"),
            @ApiResponse(responseCode = "404", description = "Ficha no encontrada")
    })
    @GetMapping("/fichas/{fichaId}")
    public ResponseEntity<FichaDocenteDetalleOut> detalle(
            Principal actor,
            @Parameter(description = "UUID de la ficha asignada") @PathVariable UUID fichaId) {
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
    @Operation(summary = "Editar título, contenido o vinculación anatómica de una ficha",
            description = "Exige versión optimista (@Version), aplica sanitización XSS y registra auditoría EDITADA.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Ficha actualizada"),
            @ApiResponse(responseCode = "400", description = "Datos o contenido inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, ficha ajena o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Ficha no encontrada"),
            @ApiResponse(responseCode = "409", description = "Conflicto de versión optimista o ficha eliminada")
    })
    @PutMapping("/fichas/{fichaId}")
    public ResponseEntity<FichaDocenteDetalleOut> editar(
            Principal actor,
            @Parameter(description = "UUID de la ficha asignada") @PathVariable UUID fichaId,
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
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Estado de publicación actualizado y auditado"),
            @ApiResponse(responseCode = "400", description = "Versión o bandera inválidas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, ficha ajena o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Ficha no encontrada"),
            @ApiResponse(responseCode = "409", description = "Conflicto de versión o ficha eliminada")
    })
    @PatchMapping("/fichas/{fichaId}/publicacion")
    public ResponseEntity<FichaDocenteDetalleOut> cambiarPublicacion(
            Principal actor,
            @Parameter(description = "UUID de la ficha asignada") @PathVariable UUID fichaId,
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
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Ficha enviada a papelera lógica con auditoría"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, ficha ajena o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Ficha no encontrada"),
            @ApiResponse(responseCode = "409", description = "Conflicto de versión o ficha ya eliminada")
    })
    @DeleteMapping("/fichas/{fichaId}")
    public ResponseEntity<Void> eliminar(
            Principal actor,
            @Parameter(description = "UUID de la ficha asignada") @PathVariable UUID fichaId,
            @Parameter(description = "Versión optimista opcional") @RequestParam(required = false) Long version) {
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
    @Operation(summary = "Restaurar una ficha eliminada lógicamente a borrador",
            description = "Restaura estrictamente a estado BORRADOR (nunca republica automáticamente) registrando auditoría RESTAURADA_BORRADOR.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Ficha restaurada en estado BORRADOR"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, ficha ajena o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Ficha no encontrada"),
            @ApiResponse(responseCode = "409", description = "La ficha no está en papelera o conflicto de versión")
    })
    @PostMapping("/fichas/{fichaId}/restaurar")
    public ResponseEntity<FichaDocenteDetalleOut> restaurar(
            Principal actor,
            @Parameter(description = "UUID de la ficha en papelera") @PathVariable UUID fichaId,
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
