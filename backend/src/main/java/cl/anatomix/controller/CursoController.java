package cl.anatomix.controller;

import cl.anatomix.dto.CursoIn;
import cl.anatomix.dto.CursoOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.service.CursoService;
import cl.anatomix.service.PurgaPapeleraService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.net.URI;
import java.security.Principal;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/**
 * Controlador REST del módulo docente para la gestión integral de cursos propios.
 *
 * <p>Expone bajo {@code /api/docente/cursos} (protegido por autoridad {@code DOCENTE}) el listado
 * activo, papelera, creación en borrador, edición, transiciones de estado, baja lógica y
 * restauración, delegando propiedad y control optimista de versiones en {@link CursoService}.
 */
@Tag(name = "Cursos")
@RestController
@Validated
@RequestMapping("/api/docente/cursos")
public class CursoController {
    private final CursoService servicio;
    private final PurgaPapeleraService purga;

    public CursoController(CursoService servicio, PurgaPapeleraService purga) { this.servicio = servicio; this.purga = purga; }

    /**
     * Carga útil para solicitar una transición de estado de un curso.
     *
     * @param version versión esperada del curso.
     * @param estado estado destino solicitado.
     */
    public record EstadoIn(@NotNull Long version, @NotNull String estado) {}

    /**
     * Carga útil que transporta la versión optimista requerida para restaurar un curso.
     *
     * @param version versión esperada del curso en papelera.
     */
    public record VersionIn(@NotNull Long version) {}

    @Operation(summary = "Eliminar definitivamente un curso propio de la papelera",
            description = "Requiere rol DOCENTE propietario, versión optimista vigente y ausencia de dependencias académicas.")
    @PostMapping("/{id}/eliminar-definitivamente")
    public ResponseEntity<Void> eliminarDefinitivamente(Principal actor, @PathVariable UUID id,
            @Valid @RequestBody VersionIn entrada) {
        purga.eliminarCursoPropio(id(actor), id, entrada.version());
        return ResponseEntity.noContent().build();
    }

    /**
     * Lista paginadamente los cursos activos del docente autenticado.
     *
     * @param actor docente autenticado.
     * @param q término opcional de búsqueda.
     * @param estado filtro opcional por estado del curso.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio de ordenamiento {@code campo,direccion} ({@code actualizadoEn}, {@code creadoEn}, {@code nombre} o {@code eliminadoEn}).
     * @return página de cursos activos del docente.
     * @throws ResponseStatusException con estado 400 si el criterio {@code sort} no está admitido.
     */
    @Operation(summary = "Listar cursos propios activos",
            description = "Requiere autoridad DOCENTE. Devuelve únicamente cursos no eliminados pertenecientes al docente autenticado.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de cursos activos propios"),
            @ApiResponse(responseCode = "400", description = "Parámetros de paginación o sort no admitidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad DOCENTE")
    })
    @GetMapping
    public PageDto<CursoOut> propios(Principal actor,
            @Parameter(description = "Búsqueda por nombre o descripción") @RequestParam(required = false) String q,
            @Parameter(description = "Filtro por estado (BORRADOR, PUBLICADO, FINALIZADO)") @RequestParam(required = false) String estado,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: actualizadoEn, creadoEn, nombre o eliminadoEn con asc|desc") @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return servicio.propios(id(actor), q, estado, pagina(page, size, sort));
    }

    /**
     * Lista paginadamente los cursos propios que se encuentran en papelera lógica.
     *
     * @param actor docente autenticado.
     * @param q término opcional de búsqueda.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio de ordenamiento {@code campo,direccion}.
     * @return página de cursos en papelera del docente.
     * @throws ResponseStatusException con estado 400 si el criterio {@code sort} no está admitido.
     */
    @Operation(summary = "Listar la papelera lógica de cursos propios",
            description = "Requiere autoridad DOCENTE. Muestra cursos eliminados lógicamente sujetos a la ventana de retención D18 (168 horas).")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de cursos en papelera"),
            @ApiResponse(responseCode = "400", description = "Parámetros de paginación o sort no admitidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad DOCENTE")
    })
    @GetMapping("/papelera")
    public PageDto<CursoOut> papelera(Principal actor,
            @Parameter(description = "Búsqueda textual en papelera") @RequestParam(required = false) String q,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: eliminadoEn, actualizadoEn, creadoEn o nombre con asc|desc") @RequestParam(defaultValue = "eliminadoEn,desc") String sort) {
        return servicio.papelera(id(actor), q, pagina(page, size, sort));
    }

    /**
     * Crea un nuevo curso en estado borrador para el docente autenticado.
     *
     * @param actor docente autenticado.
     * @param entrada datos validados del curso.
     * @return respuesta HTTP 201 con cabecera {@code Location} y el curso creado.
     */
    @Operation(summary = "Crear un curso en borrador",
            description = "Requiere autoridad DOCENTE y CSRF. Crea el curso en BORRADOR validando unicidad y asociaciones anatómicas.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Curso creado en estado BORRADOR"),
            @ApiResponse(responseCode = "400", description = "Datos inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o CSRF inválido"),
            @ApiResponse(responseCode = "409", description = "Conflicto de unicidad de nombre")
    })
    @PostMapping
    public ResponseEntity<CursoOut> crear(Principal actor, @Valid @RequestBody CursoIn entrada) {
        CursoOut salida = servicio.crear(id(actor), entrada);
        return ResponseEntity.created(URI.create("/api/docente/cursos/" + salida.id())).body(salida);
    }

    /**
     * Consulta el detalle de un curso perteneciente al docente autenticado.
     *
     * @param actor docente autenticado propietario del curso.
     * @param id identificador del curso.
     * @return detalle del curso.
     */
    @Operation(summary = "Consultar detalle de un curso propio",
            description = "Requiere autoridad DOCENTE y propiedad del curso.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Detalle completo del curso"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o curso de otro docente"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado")
    })
    @GetMapping("/{id}")
    public CursoOut detalle(Principal actor, @Parameter(description = "UUID del curso") @PathVariable UUID id) { return servicio.detalle(id(actor), id); }

    /**
     * Edita los datos de un curso perteneciente al docente autenticado.
     *
     * @param actor docente autenticado propietario del curso.
     * @param id identificador del curso a modificar.
     * @param entrada nuevos datos validados del curso.
     * @return curso actualizado.
     */
    @Operation(summary = "Editar un curso propio con control de versión",
            description = "Requiere autoridad DOCENTE, propiedad del curso y versión optimista vigente.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Curso actualizado"),
            @ApiResponse(responseCode = "400", description = "Datos inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado"),
            @ApiResponse(responseCode = "409", description = "Versión obsoleta, nombre duplicado o estado no editable")
    })
    @PutMapping("/{id}")
    public CursoOut editar(Principal actor, @Parameter(description = "UUID del curso") @PathVariable UUID id, @Valid @RequestBody CursoIn entrada) {
        return servicio.editar(id(actor), id, entrada);
    }

    /**
     * Cambia el estado de ciclo de vida de un curso propio verificando la versión optimista.
     *
     * @param actor docente autenticado propietario del curso.
     * @param id identificador del curso.
     * @param entrada versión esperada y estado destino.
     * @return curso con el estado actualizado.
     */
    @Operation(summary = "Cambiar el estado de ciclo de vida de un curso propio",
            description = "Aplica transiciones permitidas (BORRADOR, PUBLICADO, FINALIZADO) validando requisitos del curso y @Version.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Estado del curso actualizado"),
            @ApiResponse(responseCode = "400", description = "Estado destino o versión inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado"),
            @ApiResponse(responseCode = "409", description = "Transición inválida o conflicto de versión")
    })
    @PatchMapping("/{id}/estado")
    public CursoOut estado(Principal actor, @Parameter(description = "UUID del curso") @PathVariable UUID id, @Valid @RequestBody EstadoIn entrada) {
        return servicio.cambiarEstado(id(actor), id, entrada.version(), entrada.estado());
    }

    /**
     * Envía un curso propio a la papelera mediante baja lógica con control de versión.
     *
     * @param actor docente autenticado propietario del curso.
     * @param id identificador del curso a dar de baja.
     * @param version versión esperada del curso.
     */
    @Operation(summary = "Enviar un curso a la papelera (baja lógica)",
            description = "Aplica baja lógica conforme a política D18 sin destruir inscripciones ni auditoría.")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Curso enviado a papelera"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado"),
            @ApiResponse(responseCode = "409", description = "Conflicto de versión o estado")
    })
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(Principal actor, @Parameter(description = "UUID del curso") @PathVariable UUID id,
            @Parameter(description = "Versión optimista esperada") @RequestParam long version) {
        servicio.eliminar(id(actor), id, version);
    }

    /**
     * Restaura un curso propio desde la papelera dejándolo nuevamente en estado borrador.
     *
     * @param actor docente autenticado propietario del curso.
     * @param id identificador del curso en papelera.
     * @param entrada versión esperada del curso.
     * @return curso restaurado en estado borrador.
     */
    @Operation(summary = "Restaurar un curso de la papelera como borrador",
            description = "Restaura estrictamente a BORRADOR dentro del plazo D18 validando versión y colisiones de nombre.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Curso restaurado en estado BORRADOR"),
            @ApiResponse(responseCode = "400", description = "Versión faltante o inválida"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado"),
            @ApiResponse(responseCode = "409", description = "Plazo vencido, colisión de nombre o conflicto de versión")
    })
    @PostMapping("/{id}/restaurar")
    public CursoOut restaurar(Principal actor, @Parameter(description = "UUID del curso") @PathVariable UUID id, @Valid @RequestBody VersionIn entrada) {
        return servicio.restaurar(id(actor), id, entrada.version());
    }

    private UUID id(Principal actor) { return UUID.fromString(actor.getName()); }

    private PageRequest pagina(int page, int size, String sort) {
        return PaginacionRest.crear(page, size, sort, Set.of("actualizadoEn", "creadoEn", "nombre", "eliminadoEn"), false);
    }
}
