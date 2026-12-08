package cl.anatomix.controller;

import cl.anatomix.dto.AmpliacionDirectaIn;
import cl.anatomix.dto.EstudianteDetalleOut;
import cl.anatomix.dto.RechazarAmpliacionIn;
import cl.anatomix.dto.ResolverAmpliacionIn;
import cl.anatomix.dto.SolicitudAmpliacionIn;
import cl.anatomix.dto.SolicitudAmpliacionOut;
import cl.anatomix.service.AmpliacionCursoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
import java.security.Principal;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Inscripciones e invitaciones")
@RestController
@Validated
public class AmpliacionCursoController {
    private final AmpliacionCursoService servicio;

    public AmpliacionCursoController(AmpliacionCursoService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Solicitar ampliación individual de plazo para un curso inscrito")
    @PostMapping("/api/me/cursos/{cursoId}/ampliaciones")
    public ResponseEntity<SolicitudAmpliacionOut> solicitar(
            Principal actor,
            @PathVariable UUID cursoId,
            @Valid @RequestBody SolicitudAmpliacionIn entrada) {
        SolicitudAmpliacionOut creada = servicio.solicitar(id(actor), cursoId, entrada);
        return ResponseEntity.created(URI.create("/api/me/cursos/" + cursoId + "/ampliaciones"))
                .cacheControl(CacheControl.noStore())
                .body(creada);
    }

    @Operation(summary = "Consultar solicitudes de ampliación propias en un curso inscrito")
    @GetMapping("/api/me/cursos/{cursoId}/ampliaciones")
    public ResponseEntity<List<SolicitudAmpliacionOut>> misSolicitudes(
            Principal actor,
            @PathVariable UUID cursoId) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.misSolicitudes(id(actor), cursoId));
    }

    @Operation(summary = "Listar solicitudes de ampliación de los cursos del docente")
    @GetMapping("/api/docente/ampliaciones")
    public ResponseEntity<List<SolicitudAmpliacionOut>> listarPorDocente(
            Principal actor,
            @RequestParam(required = false) UUID cursoId,
            @RequestParam(required = false) String estado) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.listarPorDocente(id(actor), cursoId, estado));
    }

    @Operation(summary = "Aprobar una solicitud de ampliación individual")
    @PostMapping("/api/docente/ampliaciones/{solicitudId}/aprobar")
    public ResponseEntity<SolicitudAmpliacionOut> aprobar(
            Principal actor,
            @PathVariable UUID solicitudId,
            @Valid @RequestBody ResolverAmpliacionIn entrada) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.aprobar(id(actor), solicitudId, entrada));
    }

    @Operation(summary = "Rechazar una solicitud de ampliación individual")
    @PostMapping("/api/docente/ampliaciones/{solicitudId}/rechazar")
    public ResponseEntity<SolicitudAmpliacionOut> rechazar(
            Principal actor,
            @PathVariable UUID solicitudId,
            @Valid @RequestBody RechazarAmpliacionIn entrada) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.rechazar(id(actor), solicitudId, entrada));
    }

    @Operation(summary = "Conceder directamente una ampliación individual a un estudiante inscrito")
    @PostMapping("/api/docente/estudiantes/{inscripcionId}/ampliacion")
    public ResponseEntity<EstudianteDetalleOut> concederDirecta(
            Principal actor,
            @PathVariable UUID inscripcionId,
            @Valid @RequestBody AmpliacionDirectaIn entrada) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.concederDirecta(id(actor), inscripcionId, entrada));
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }
}
