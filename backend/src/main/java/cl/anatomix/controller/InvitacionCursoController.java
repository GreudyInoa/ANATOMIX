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

/** Gestión docente de la invitación privada y participantes de un curso propio. */
@RestController
@Validated
@RequestMapping("/api/docente/cursos/{cursoId}")
public class InvitacionCursoController {
    private static final Set<String> ORDENES_PERMITIDOS = Set.of("inscritoEn,desc", "nombre,asc");

    private final InvitacionCursoService servicio;

    public InvitacionCursoController(InvitacionCursoService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Consultar la invitación privada vigente del curso")
    @GetMapping("/invitacion")
    public ResponseEntity<InvitacionCursoOut> obtener(Principal actor, @PathVariable UUID cursoId) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.obtener(id(actor), cursoId));
    }

    @Operation(summary = "Regenerar código y enlace de invitación revocando el anterior sin expulsar inscritos")
    @PostMapping("/invitacion/regenerar")
    public ResponseEntity<InvitacionCursoOut> regenerar(Principal actor, @PathVariable UUID cursoId) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.regenerar(id(actor), cursoId));
    }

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
