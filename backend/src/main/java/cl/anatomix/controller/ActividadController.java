package cl.anatomix.controller;

import cl.anatomix.dto.*;
import cl.anatomix.service.ActividadService;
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
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/**
 * Controlador REST del módulo de actividades educativas para el CRUD de la biblioteca docente
 * y el consumo autenticado de actividades publicadas.
 *
 * <p>Las rutas {@code /api/docente/actividades/**} requieren autoridad {@code DOCENTE}, mientras
 * que {@code /api/actividades/**} exige sesión autenticada sin acceso anónimo. Delega propiedad,
 * publicación y cálculo de puntajes en {@link ActividadService}.
 */
@Tag(name = "Actividades")
@RestController
@Validated
public class ActividadController {
    private static final Set<String> ORDENES_PERMITIDOS = Set.of("actualizadoEn", "creadoEn", "titulo");
    private final ActividadService servicio;
    public ActividadController(ActividadService servicio) { this.servicio = servicio; }

    /**
     * Carga útil para alternar el estado de publicación de una actividad con control optimista de versión.
     *
     * @param version versión esperada de la actividad.
     * @param publicada {@code true} para publicar; {@code false} para volver a borrador.
     */
    public record PublicacionIn(@NotNull Long version, @NotNull Boolean publicada) {}

    /**
     * Lista paginadamente las actividades educativas creadas por el docente autenticado.
     *
     * @param actor docente autenticado.
     * @param q término opcional de búsqueda.
     * @param estado filtro opcional de estado editorial.
     * @param tipo filtro opcional por tipo de actividad.
     * @param modeloId filtro opcional por modelo anatómico asociado.
     * @param page número de página basado en cero.
     * @param size cantidad de elementos por página (entre 1 y 50).
     * @param sort criterio de ordenamiento {@code campo,direccion} ({@code actualizadoEn}, {@code creadoEn} o {@code titulo}).
     * @return página de actividades propias del docente.
     * @throws ResponseStatusException con estado 400 si el criterio {@code sort} no está permitido.
     */
    @Operation(summary = "Listar actividades propias de la biblioteca docente",
            description = "Requiere autoridad DOCENTE. Devuelve únicamente actividades creadas por el docente autenticado.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de actividades propias del docente"),
            @ApiResponse(responseCode = "400", description = "Parámetros de paginación o sort no admitidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad DOCENTE")
    })
    @GetMapping("/api/docente/actividades")
    public PageDto<ActividadOut> propias(
            Principal actor,
            @Parameter(description = "Búsqueda por título o descripción") @RequestParam(required = false) String q,
            @Parameter(description = "Filtro por estado (BORRADOR, PUBLICADA)") @RequestParam(required = false) String estado,
            @Parameter(description = "Filtro por tipo de actividad") @RequestParam(required = false) String tipo,
            @Parameter(description = "Filtro por UUID de modelo anatómico") @RequestParam(required = false) UUID modeloId,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: actualizadoEn, creadoEn o titulo con asc|desc") @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return servicio.propias(id(actor), q, estado, tipo, modeloId, pagina(page, size, sort));
    }

    /**
     * Crea una actividad educativa en estado borrador dentro de la biblioteca del docente.
     *
     * @param actor docente autenticado creador de la actividad.
     * @param entrada datos validados de la actividad y sus preguntas.
     * @return respuesta HTTP 201 con cabecera {@code Location} y la actividad creada.
     */
    @Operation(summary = "Crear un borrador docente en la biblioteca",
            description = "Requiere autoridad DOCENTE y CSRF. Crea la actividad en BORRADOR verificando unicidad de título.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Actividad creada en BORRADOR con cabecera Location"),
            @ApiResponse(responseCode = "400", description = "Datos o preguntas inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o CSRF inválido"),
            @ApiResponse(responseCode = "409", description = "Título activo duplicado para el docente")
    })
    @PostMapping("/api/docente/actividades")
    public ResponseEntity<ActividadOut> crear(Principal actor, @Valid @RequestBody ActividadIn entrada) {
        ActividadOut salida = servicio.crear(id(actor), entrada);
        return ResponseEntity.created(URI.create("/api/docente/actividades/" + salida.id())).body(salida);
    }

    /**
     * Consulta el detalle docente de una actividad propia incluyendo sus claves de corrección.
     *
     * @param actor docente autenticado propietario de la actividad.
     * @param id identificador de la actividad.
     * @return detalle completo de la actividad docente.
     */
    @Operation(summary = "Consultar detalle docente de una actividad propia",
            description = "Requiere autoridad DOCENTE y propiedad. Incluye claves de corrección para edición.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Detalle docente completo de la actividad"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o actividad de otro docente"),
            @ApiResponse(responseCode = "404", description = "Actividad no encontrada")
    })
    @GetMapping("/api/docente/actividades/{id}")
    public ActividadOut detalleDocente(Principal actor, @Parameter(description = "UUID de la actividad") @PathVariable UUID id) {
        return servicio.detalleDocente(id(actor), id);
    }

    /**
     * Edita una actividad educativa propia mientras se encuentra en estado borrador.
     *
     * @param actor docente autenticado propietario de la actividad.
     * @param id identificador de la actividad a modificar.
     * @param entrada nuevos datos validados de la actividad.
     * @return actividad actualizada.
     */
    @Operation(summary = "Editar una actividad propia en borrador",
            description = "Requiere autoridad DOCENTE, propiedad, estado BORRADOR, ausencia de intentos previos y @Version vigente.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Actividad actualizada"),
            @ApiResponse(responseCode = "400", description = "Datos o preguntas inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, actividad ajena o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Actividad no encontrada"),
            @ApiResponse(responseCode = "409", description = "Actividad publicada, con intentos previos, título duplicado o versión obsoleta")
    })
    @PutMapping("/api/docente/actividades/{id}")
    public ActividadOut editar(Principal actor, @Parameter(description = "UUID de la actividad") @PathVariable UUID id, @Valid @RequestBody ActividadIn entrada) {
        return servicio.editar(id(actor), id, entrada);
    }

    /**
     * Consulta los cursos asociados a una actividad propia, incluidos los cursos en papelera.
     *
     * @param actor docente autenticado propietario de la actividad.
     * @param id identificador de la actividad.
     * @return cursos consultables y cantidad total de vínculos.
     */
    @Operation(summary = "Consultar los cursos asociados a una actividad propia",
            description = "Devuelve los cursos que el docente puede consultar y que usan la actividad, incluidos los de papelera.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Cursos asociados"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o actividad ajena"),
            @ApiResponse(responseCode = "404", description = "Actividad no encontrada")
    })
    @GetMapping("/api/docente/actividades/{id}/cursos-asociados")
    public ActividadCursosAsociadosOut cursosAsociados(Principal actor,
            @Parameter(description = "UUID de la actividad") @PathVariable UUID id) {
        return servicio.cursosAsociados(id(actor), id);
    }

    /**
     * Elimina lógicamente una actividad propia que no posea cursos activos vinculados.
     *
     * @param actor docente autenticado propietario de la actividad.
     * @param id identificador de la actividad a dar de baja.
     */
    @Operation(summary = "Eliminar lógicamente una actividad propia",
            description = "Aplica baja lógica preservando intentos históricos. Impide eliminar si existen cursos activos vinculados.")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Actividad eliminada lógicamente"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, actividad ajena o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Actividad no encontrada"),
            @ApiResponse(responseCode = "409", description = "La actividad tiene cursos activos vinculados")
    })
    @DeleteMapping("/api/docente/actividades/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(Principal actor, @Parameter(description = "UUID de la actividad") @PathVariable UUID id) { servicio.eliminar(id(actor), id); }

    /**
     * Publica una actividad propia o la devuelve a estado borrador validando la versión optimista.
     *
     * @param actor docente autenticado propietario de la actividad.
     * @param id identificador de la actividad.
     * @param entrada versión esperada y bandera de publicación objetivo.
     * @return actividad con su estado de publicación actualizado.
     */
    @Operation(summary = "Publicar o volver a borrador una actividad propia",
            description = "Valida integridad de preguntas antes de publicar y exige control optimista de versión.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Estado de publicación actualizado"),
            @ApiResponse(responseCode = "400", description = "Versión o bandera faltante"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, actividad ajena o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Actividad no encontrada"),
            @ApiResponse(responseCode = "409", description = "Sin preguntas válidas, estado repetido o versión obsoleta")
    })
    @PatchMapping("/api/docente/actividades/{id}/publicacion")
    public ActividadOut publicar(Principal actor, @Parameter(description = "UUID de la actividad") @PathVariable UUID id, @Valid @RequestBody PublicacionIn entrada) {
        return servicio.publicar(id(actor), id, entrada.version(), entrada.publicada());
    }

    /**
     * Lista paginadamente las actividades educativas publicadas disponibles para usuarios autenticados.
     *
     * @param q término opcional de búsqueda.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio de ordenamiento {@code campo,direccion}.
     * @return página de actividades publicadas sin exponer respuestas correctas.
     * @throws ResponseStatusException con estado 400 si el criterio {@code sort} no está permitido.
     */
    @Operation(summary = "Listar actividades educativas publicadas",
            description = "Requiere sesión autenticada (nunca acceso anónimo). Omite claves correctas y explicaciones.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de actividades publicadas"),
            @ApiResponse(responseCode = "400", description = "Parámetros de paginación o sort no admitidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa")
    })
    @GetMapping("/api/actividades/publicadas")
    public PageDto<ActividadOut> publicadas(
            @Parameter(description = "Búsqueda por título o descripción") @RequestParam(required = false) String q,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: actualizadoEn, creadoEn o titulo con asc|desc") @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
        return servicio.publicadas(q, pagina(page, size, sort));
    }

    /**
     * Consulta el detalle público (sin claves correctas) de una actividad publicada para un usuario autenticado.
     *
     * @param id identificador de la actividad publicada.
     * @return representación pública de la actividad.
     */
    @Operation(summary = "Consultar detalle autenticado de una actividad publicada",
            description = "Requiere sesión autenticada. Entrega preguntas sin marcar alternativas correctas ni explicaciones.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Detalle de actividad publicada sin claves correctas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "404", description = "Actividad no encontrada o no publicada")
    })
    @GetMapping("/api/actividades/{id}")
    public ActividadOut detalle(@Parameter(description = "UUID de la actividad publicada") @PathVariable UUID id) { return servicio.detallePublico(id); }

    /**
     * Registra y corrige en backend un intento directo sobre una actividad educativa publicada.
     *
     * @param actor usuario autenticado que responde la actividad.
     * @param id identificador de la actividad publicada.
     * @param entrada respuestas enviadas por el estudiante.
     * @return respuesta HTTP 201 con cabecera {@code Location} y el intento calificado.
     */
    @Operation(summary = "Responder una actividad educativa publicada",
            description = "Requiere sesión y CSRF. Deriva el usuario desde la sesión, calcula puntaje y retroalimentación en backend y rechaza doble entrega (409).")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Intento calificado y registrado con cabecera Location"),
            @ApiResponse(responseCode = "400", description = "Respuestas incompletas o inválidas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Token CSRF ausente o inválido"),
            @ApiResponse(responseCode = "404", description = "Actividad no encontrada o no publicada"),
            @ApiResponse(responseCode = "409", description = "La cuenta ya entregó esta actividad")
    })
    @PostMapping("/api/actividades/{id}/intentos")
    public ResponseEntity<IntentoActividadOut> responder(Principal actor, @Parameter(description = "UUID de la actividad publicada") @PathVariable UUID id,
            @Valid @RequestBody IntentoActividadIn entrada) {
        IntentoActividadOut salida = servicio.responder(id(actor), id, entrada);
        return ResponseEntity.created(URI.create("/api/actividades/" + id + "/intentos/" + salida.id()))
                .body(salida);
    }

    private UUID id(Principal actor) { return UUID.fromString(actor.getName()); }
    private PageRequest pagina(int page, int size, String sort) {
        return PaginacionRest.crear(page, size, sort, ORDENES_PERMITIDOS, false);
    }
}
