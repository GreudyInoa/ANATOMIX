package cl.anatomix.controller;

import cl.anatomix.dto.CursoIn;
import cl.anatomix.dto.CursoOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.service.CursoService;
import io.swagger.v3.oas.annotations.Operation;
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
@RestController
@Validated
@RequestMapping("/api/docente/cursos")
public class CursoController {
    private final CursoService servicio;

    public CursoController(CursoService servicio) { this.servicio = servicio; }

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
    @Operation(summary = "Listar cursos propios activos")
    @GetMapping
    public PageDto<CursoOut> propios(Principal actor, @RequestParam(required = false) String q,
            @RequestParam(required = false) String estado, @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "actualizadoEn,desc") String sort) {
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
    @Operation(summary = "Listar la papelera de cursos")
    @GetMapping("/papelera")
    public PageDto<CursoOut> papelera(Principal actor, @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "eliminadoEn,desc") String sort) {
        return servicio.papelera(id(actor), q, pagina(page, size, sort));
    }

    /**
     * Crea un nuevo curso en estado borrador para el docente autenticado.
     *
     * @param actor docente autenticado.
     * @param entrada datos validados del curso.
     * @return respuesta HTTP 201 con cabecera {@code Location} y el curso creado.
     */
    @Operation(summary = "Crear un curso en borrador")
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
    @GetMapping("/{id}")
    public CursoOut detalle(Principal actor, @PathVariable UUID id) { return servicio.detalle(id(actor), id); }

    /**
     * Edita los datos de un curso perteneciente al docente autenticado.
     *
     * @param actor docente autenticado propietario del curso.
     * @param id identificador del curso a modificar.
     * @param entrada nuevos datos validados del curso.
     * @return curso actualizado.
     */
    @PutMapping("/{id}")
    public CursoOut editar(Principal actor, @PathVariable UUID id, @Valid @RequestBody CursoIn entrada) {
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
    @PatchMapping("/{id}/estado")
    public CursoOut estado(Principal actor, @PathVariable UUID id, @Valid @RequestBody EstadoIn entrada) {
        return servicio.cambiarEstado(id(actor), id, entrada.version(), entrada.estado());
    }

    /**
     * Envía un curso propio a la papelera mediante baja lógica con control de versión.
     *
     * @param actor docente autenticado propietario del curso.
     * @param id identificador del curso a dar de baja.
     * @param version versión esperada del curso.
     */
    @Operation(summary = "Enviar un curso a la papelera (baja lógica)")
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(Principal actor, @PathVariable UUID id, @RequestParam long version) {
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
    @Operation(summary = "Restaurar un curso de la papelera como borrador")
    @PostMapping("/{id}/restaurar")
    public CursoOut restaurar(Principal actor, @PathVariable UUID id, @Valid @RequestBody VersionIn entrada) {
        return servicio.restaurar(id(actor), id, entrada.version());
    }

    private UUID id(Principal actor) { return UUID.fromString(actor.getName()); }

    private PageRequest pagina(int page, int size, String sort) {
        String[] partes = sort.split(",", -1);
        if (partes.length != 2 || !Set.of("actualizadoEn", "creadoEn", "nombre", "eliminadoEn").contains(partes[0])
                || !Set.of("asc", "desc").contains(partes[1])) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        }
        return PageRequest.of(page, size, Sort.by(Sort.Direction.fromString(partes[1]), partes[0]));
    }
}
