package cl.anatomix.controller;

import cl.anatomix.dto.InvitacionCursoOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.ParticipanteCursoOut;
import cl.anatomix.service.InvitacionCursoService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.security.Principal;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Controlador REST del módulo docente para administrar la invitación privada y el listado de
 * participantes de un curso propio.
 *
 * <p>Opera bajo {@code /api/docente/cursos/{cursoId}} con autoridad {@code DOCENTE} y cabeceras
 * {@code Cache-Control: no-store}, delegando verificación de propiedad del curso y generación
 * segura de códigos en {@link InvitacionCursoService}.
 */
@RestController
@Validated
@RequestMapping("/api/docente/cursos/{cursoId}")
public class InvitacionCursoController {
    private static final Set<String> ORDENES_PERMITIDOS = Set.of("inscritoEn,desc", "nombre,asc");

    private final InvitacionCursoService servicio;

    public InvitacionCursoController(InvitacionCursoService servicio) {
        this.servicio = servicio;
    }

    /**
     * Consulta el código y enlace de invitación privado vigente del curso.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @return respuesta HTTP 200 sin caché con la invitación vigente.
     */
    @Operation(summary = "Consultar la invitación privada vigente del curso")
    @GetMapping("/invitacion")
    public ResponseEntity<InvitacionCursoOut> obtener(Principal actor, @PathVariable UUID cursoId) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.obtener(id(actor), cursoId));
    }

    /**
     * Regenera el código de invitación del curso revocando el anterior sin afectar a estudiantes ya inscritos.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @return respuesta HTTP 200 sin caché con la nueva invitación activa.
     */
    @Operation(summary = "Regenerar código y enlace de invitación revocando el anterior sin expulsar inscritos")
    @PostMapping("/invitacion/regenerar")
    public ResponseEntity<InvitacionCursoOut> regenerar(Principal actor, @PathVariable UUID cursoId) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.regenerar(id(actor), cursoId));
    }

    /**
     * Lista paginadamente los participantes inscritos en un curso del docente.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param q término opcional de búsqueda por nombre o correo.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio permitido: {@code inscritoEn,desc} o {@code nombre,asc}.
     * @return respuesta HTTP 200 sin caché con la página de participantes.
     * @throws ResponseStatusException con estado 400 si el criterio {@code sort} no está admitido.
     */
    @Operation(summary = "Listar estudiantes inscritos en el curso propio")
    @GetMapping("/participantes")
    public ResponseEntity<PageDto<ParticipanteCursoOut>> participantes(
            Principal actor,
            @PathVariable UUID cursoId,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "inscritoEn,desc") String sort) {
        if (!ORDENES_PERMITIDOS.contains(sort)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        }
        String orden = sort.startsWith("nombre") ? "nombre" : "inscritoEn";
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.participantes(id(actor), cursoId, q, orden, PageRequest.of(page, size)));
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }
}
