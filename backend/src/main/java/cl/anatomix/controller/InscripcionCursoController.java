package cl.anatomix.controller;

import cl.anatomix.dto.CodigoInvitacionIn;
import cl.anatomix.dto.CursoEstudianteOut;
import cl.anatomix.dto.InscripcionCursoOut;
import cl.anatomix.dto.InscripcionResumenOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.PresentacionInvitacionOut;
import cl.anatomix.service.InscripcionCursoService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.util.Set;
import java.util.UUID;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Validated
public class InscripcionCursoController {
    private static final Set<String> DISPOSICIONES = Set.of("attachment", "inline");

    private final InscripcionCursoService servicio;

    public InscripcionCursoController(InscripcionCursoService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Consultar la presentación básica de un curso privado mediante código de invitación")
    @GetMapping("/api/invitaciones/{codigo}")
    public ResponseEntity<PresentacionInvitacionOut> previsualizar(Principal actor, @PathVariable String codigo) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.previsualizar(id(actor), codigo));
    }

    @Operation(summary = "Confirmar inscripción privada en un curso publicado mediante código de invitación")
    @PostMapping("/api/me/inscripciones")
    public ResponseEntity<InscripcionCursoOut> inscribirse(
            Principal actor,
            @Valid @RequestBody CodigoInvitacionIn entrada) {
        var resultado = servicio.inscribirse(id(actor), entrada.codigo());
        if (resultado.creada()) {
            return ResponseEntity.created(URI.create("/api/me/cursos/" + resultado.inscripcion().cursoId()))
                    .cacheControl(CacheControl.noStore())
                    .body(resultado.inscripcion());
        }
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(resultado.inscripcion());
    }

    @Operation(summary = "Listar cursos privados publicados donde el estudiante está inscrito")
    @GetMapping("/api/me/inscripciones")
    public ResponseEntity<PageDto<InscripcionResumenOut>> misInscripciones(
            Principal actor,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "12") @Min(1) @Max(50) int size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.misInscripciones(id(actor), q, PageRequest.of(page, size)));
    }

    @Operation(summary = "Acceder al curso privado autorizado del estudiante inscrito")
    @GetMapping("/api/me/cursos/{cursoId}")
    public ResponseEntity<CursoEstudianteOut> detalleCurso(Principal actor, @PathVariable UUID cursoId) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.detalleCursoInscrito(id(actor), cursoId));
    }

    @Operation(summary = "Visualizar o descargar un archivo privado autorizado de un curso en el que el estudiante está inscrito")
    @GetMapping("/api/me/cursos/{cursoId}/recursos/{recursoId}/archivo")
    public ResponseEntity<Resource> descargarArchivo(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID recursoId,
            @RequestParam(defaultValue = "attachment") String disposicion) throws IOException {
        if (!DISPOSICIONES.contains(disposicion)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Disposición de descarga inválida.");
        }
        var descarga = servicio.descargarArchivoCursoInscrito(id(actor), cursoId, recursoId);
        ContentDisposition cd = ContentDisposition.builder(disposicion)
                .filename(descarga.nombreOriginal(), StandardCharsets.UTF_8)
                .build();
        long longitud = descarga.tamanoBytes() > 0 ? descarga.tamanoBytes() : descarga.recurso().contentLength();
        String csp = "inline".equals(disposicion) && MediaType.APPLICATION_PDF_VALUE.equals(descarga.mimeType())
                ? "default-src 'none'; frame-ancestors 'self'; object-src 'self'"
                : "default-src 'none'; frame-ancestors 'self'; sandbox";
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", csp)
                .header(HttpHeaders.CONTENT_DISPOSITION, cd.toString())
                .contentType(MediaType.parseMediaType(descarga.mimeType()))
                .contentLength(longitud)
                .body(descarga.recurso());
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }
}
