package cl.anatomix.controller;

import cl.anatomix.dto.ActividadDisponibleOut;
import cl.anatomix.dto.AsociarPracticasIn;
import cl.anatomix.dto.CopiarPracticaIn;
import cl.anatomix.dto.GuardarEnBibliotecaIn;
import cl.anatomix.dto.OrdenPracticaIn;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.PracticaCursoIn;
import cl.anatomix.dto.PracticaCursoOut;
import cl.anatomix.dto.ReordenarIdsIn;
import cl.anatomix.service.PracticaCursoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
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

/**
 * Controlador REST del módulo docente para administrar las prácticas educativas asociadas a un
 * curso privado.
 *
 * <p>Expone bajo {@code /api/docente/cursos/{cursoId}/practicas} (protegido por autoridad
 * {@code DOCENTE}) el listado, catálogo de actividades propias disponibles, creación, asociación,
 * edición, reordenamiento, desvinculación y baja lógica de prácticas exclusivas, delegando las
 * reglas de dominio en {@link PracticaCursoService}.
 */
@Tag(name = "Prácticas y evaluaciones")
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

    /**
     * Lista paginadamente las prácticas educativas asociadas al curso del docente.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param q término opcional de búsqueda.
     * @param tipo filtro opcional por tipo de actividad.
     * @param modeloId filtro opcional por modelo anatómico asociado.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio {@code campo,direccion} permitido ({@code orden}, {@code agregadoEn}, {@code titulo} o {@code actualizadoEn}).
     * @return página de prácticas asociadas al curso.
     * @throws ResponseStatusException con estado 400 si el criterio {@code sort} no está admitido.
     */
    @Operation(summary = "Listar y buscar prácticas asociadas al curso",
            description = "Requiere autoridad DOCENTE y propiedad del curso.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de prácticas asociadas"),
            @ApiResponse(responseCode = "400", description = "Parámetros de paginación o sort no admitidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o curso ajeno"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado")
    })
    @GetMapping
    public PageDto<PracticaCursoOut> listar(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "Búsqueda por título") @RequestParam(required = false) String q,
            @Parameter(description = "Filtro por tipo de actividad") @RequestParam(required = false) String tipo,
            @Parameter(description = "Filtro por UUID de modelo anatómico") @RequestParam(required = false) UUID modeloId,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: orden, agregadoEn, titulo o actualizadoEn con asc|desc") @RequestParam(defaultValue = "orden,asc") String sort) {
        return servicio.listar(id(actor), cursoId, q, tipo, modeloId, paginaPracticas(page, size, sort));
    }

    /**
     * Lista paginadamente las actividades de la biblioteca docente disponibles para asociar al curso.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param q término opcional de búsqueda.
     * @param tipo filtro opcional por tipo de actividad.
     * @param modeloId filtro opcional por modelo anatómico asociado.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio {@code campo,direccion} permitido ({@code actualizadoEn}, {@code creadoEn} o {@code titulo}).
     * @return página de actividades disponibles para asociar.
     * @throws ResponseStatusException con estado 400 si el criterio {@code sort} no está admitido.
     */
    @Operation(summary = "Listar actividades propias disponibles para añadir al curso",
            description = "Requiere autoridad DOCENTE y propiedad del curso. Excluye actividades ya asociadas.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de actividades disponibles"),
            @ApiResponse(responseCode = "400", description = "Parámetros de paginación o sort no admitidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o curso ajeno"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado")
    })
    @GetMapping("/disponibles")
    public PageDto<ActividadDisponibleOut> disponibles(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "Búsqueda por título") @RequestParam(required = false) String q,
            @Parameter(description = "Filtro por tipo de actividad") @RequestParam(required = false) String tipo,
            @Parameter(description = "Filtro por UUID de modelo anatómico") @RequestParam(required = false) UUID modeloId,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "12") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: actualizadoEn, creadoEn o titulo con asc|desc") @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return servicio.disponibles(id(actor), cursoId, q, tipo, modeloId, paginaDisponibles(page, size, sort));
    }

    /**
     * Consulta el detalle docente completo de una práctica asociada al curso.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la actividad práctica.
     * @return detalle de la práctica en el contexto del curso.
     */
    @Operation(summary = "Consultar detalle docente de una práctica del curso",
            description = "Requiere autoridad DOCENTE y propiedad del curso.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Detalle de la práctica en el curso"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o curso ajeno"),
            @ApiResponse(responseCode = "404", description = "Curso o práctica no encontrados")
    })
    @GetMapping("/{actividadId}")
    public PracticaCursoOut detalle(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la actividad práctica") @PathVariable UUID actividadId) {
        return servicio.detalle(id(actor), cursoId, actividadId);
    }

    /**
     * Crea una nueva práctica educativa y la asocia directamente al curso indicado.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param entrada definición validada de la práctica.
     * @return respuesta HTTP 201 con cabecera {@code Location} y la práctica creada.
     */
    @Operation(summary = "Crear una práctica educativa y asociarla al curso",
            description = "Requiere autoridad DOCENTE, propiedad del curso y CSRF.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Práctica creada y asociada al curso"),
            @ApiResponse(responseCode = "400", description = "Datos o preguntas inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado"),
            @ApiResponse(responseCode = "409", description = "Título duplicado o estado del curso incompatible")
    })
    @PostMapping
    public ResponseEntity<PracticaCursoOut> crear(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Valid @RequestBody PracticaCursoIn entrada) {
        PracticaCursoOut salida = servicio.crear(id(actor), cursoId, entrada);
        return ResponseEntity.created(URI.create("/api/docente/cursos/" + cursoId + "/practicas/" + salida.id()))
                .body(salida);
    }

    /**
     * Asocia al curso una o más actividades propias existentes de la biblioteca del docente.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param entrada identificadores validados de actividades a asociar.
     * @return lista resultante de prácticas asociadas al curso (HTTP 201).
     */
    @Operation(summary = "Asociar actividades propias existentes al curso",
            description = "Requiere autoridad DOCENTE, propiedad del curso y de las actividades, más CSRF.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Actividades asociadas al curso"),
            @ApiResponse(responseCode = "400", description = "Lista de identificadores inválida"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, recurso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso o actividad no encontrados"),
            @ApiResponse(responseCode = "409", description = "Alguna actividad ya estaba asociada al curso")
    })
    @PostMapping("/asociar")
    @ResponseStatus(HttpStatus.CREATED)
    public List<PracticaCursoOut> asociar(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Valid @RequestBody AsociarPracticasIn entrada) {
        return servicio.asociarExistentes(id(actor), cursoId, entrada);
    }

    /**
     * Edita una práctica asociada al curso aplicando control optimista de versión.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la práctica a editar.
     * @param entrada datos actualizados de la práctica.
     * @return práctica actualizada.
     */
    @Operation(summary = "Editar una práctica del curso con control de versión",
            description = "Requiere autoridad DOCENTE, propiedad, versión optimista vigente y CSRF.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Práctica actualizada"),
            @ApiResponse(responseCode = "400", description = "Datos o preguntas inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, recurso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso o práctica no encontrados"),
            @ApiResponse(responseCode = "409", description = "Conflicto de versión o título duplicado")
    })
    @PutMapping("/{actividadId}")
    public PracticaCursoOut editar(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la actividad práctica") @PathVariable UUID actividadId,
            @Valid @RequestBody PracticaCursoIn entrada) {
        return servicio.editar(id(actor), cursoId, actividadId, entrada);
    }

    /**
     * Actualiza la posición de orden de una práctica específica dentro del curso.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la práctica.
     * @param entrada nuevo índice de orden validado.
     * @return práctica con el orden actualizado.
     */
    @Operation(summary = "Actualizar el orden de una práctica dentro del curso")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Orden de la práctica actualizado"),
            @ApiResponse(responseCode = "400", description = "Índice de orden inválido"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso o práctica no encontrados")
    })
    @PatchMapping("/{actividadId}/orden")
    public PracticaCursoOut actualizarOrden(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la actividad práctica") @PathVariable UUID actividadId,
            @Valid @RequestBody OrdenPracticaIn entrada) {
        return servicio.actualizarOrden(id(actor), cursoId, actividadId, entrada);
    }

    /**
     * Persiste el orden completo y sin duplicados de todas las prácticas del curso.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param entrada secuencia completa de identificadores en el orden deseado.
     * @return lista ordenada de prácticas del curso.
     */
    @Operation(summary = "Persistir el orden completo de prácticas del curso sin duplicados")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Lista reordenada de prácticas del curso"),
            @ApiResponse(responseCode = "400", description = "Secuencia incompleta o con duplicados"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado")
    })
    @PutMapping("/orden")
    public List<PracticaCursoOut> reordenar(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Valid @RequestBody ReordenarIdsIn entrada) {
        return servicio.reordenar(id(actor), cursoId, entrada);
    }

    /**
     * Desvincula una práctica del curso conservando la actividad en la biblioteca docente.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la práctica a retirar.
     */
    @Operation(summary = "Retirar una práctica del curso sin eliminar la actividad")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Práctica desvinculada del curso"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso o asociación no encontrados")
    })
    @DeleteMapping("/{actividadId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void retirar(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la actividad práctica") @PathVariable UUID actividadId,
            @Parameter(description = "Guardar en Mi biblioteca antes de retirar si es copia exclusiva")
            @RequestParam(defaultValue = "false") boolean guardarEnBiblioteca,
            @Parameter(description = "Nuevo nombre opcional al guardar en Mi biblioteca antes de retirar")
            @RequestParam(required = false) String titulo) {
        servicio.retirarDelCurso(id(actor), cursoId, actividadId, guardarEnBiblioteca, titulo);
    }

    @Operation(summary = "Guardar una práctica exclusiva del curso en Mi biblioteca sin duplicarla")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Práctica disponible en Mi biblioteca"),
            @ApiResponse(responseCode = "400", description = "Nombre inválido"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o recurso ajeno"),
            @ApiResponse(responseCode = "404", description = "Curso o práctica no encontrados"),
            @ApiResponse(responseCode = "409", description = "Ya existe una actividad con este nombre en Mi biblioteca")
    })
    @PatchMapping("/{actividadId}/biblioteca")
    public PracticaCursoOut guardarEnBiblioteca(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la actividad práctica") @PathVariable UUID actividadId,
            @Valid @RequestBody(required = false) GuardarEnBibliotecaIn entrada) {
        return servicio.guardarEnBiblioteca(id(actor), cursoId, actividadId,
                entrada != null ? entrada.titulo() : null);
    }

    @Operation(summary = "Crear una copia editable independiente a partir de una práctica vinculada")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Copia editable creada y asociada al curso"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o recurso ajeno"),
            @ApiResponse(responseCode = "404", description = "Curso o práctica no encontrados"),
            @ApiResponse(responseCode = "409", description = "El curso está publicado o la práctica conserva entregas en este curso")
    })
    @PostMapping("/{actividadId}/copiar")
    @ResponseStatus(HttpStatus.CREATED)
    public PracticaCursoOut crearCopiaPersonalizada(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la actividad práctica origen") @PathVariable UUID actividadId,
            @RequestBody(required = false) CopiarPracticaIn entrada) {
        return servicio.crearCopiaPersonalizada(id(actor), cursoId, actividadId,
                entrada != null && entrada.conservarEnBiblioteca());
    }

    /**
     * Aplica baja lógica a una práctica exclusiva del curso verificando su versión optimista.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la práctica exclusiva.
     * @param version versión esperada de la práctica.
     */
    @Operation(summary = "Eliminar lógicamente una práctica exclusiva del curso")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Práctica exclusiva eliminada lógicamente"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso o práctica no encontrados"),
            @ApiResponse(responseCode = "409", description = "Conflicto de versión o práctica compartida con otros cursos")
    })
    @DeleteMapping("/{actividadId}/eliminar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminarExclusiva(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la actividad práctica") @PathVariable UUID actividadId,
            @Parameter(description = "Versión optimista esperada") @RequestParam long version) {
        servicio.eliminarExclusiva(id(actor), cursoId, actividadId, version);
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }

    private PageRequest paginaPracticas(int page, int size, String sort) {
        return PaginacionRest.crearConAlias(
                page, size, sort, ORDENES_PRACTICAS, Sort.Order.asc("agregadoEn"), Sort.Order.asc("id"));
    }

    private PageRequest paginaDisponibles(int page, int size, String sort) {
        return PaginacionRest.crear(page, size, sort, ORDENES_DISPONIBLES, true);
    }
}
