package cl.anatomix.controller;

import cl.anatomix.dto.CodigoInvitacionIn;
import cl.anatomix.dto.CursoEstudianteOut;
import cl.anatomix.dto.InscripcionCursoOut;
import cl.anatomix.dto.InscripcionResumenOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.PresentacionInvitacionOut;
import cl.anatomix.service.InscripcionCursoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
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

/** Controlador REST estudiantil para inscripciones por código de invitación, acceso a cursos privados y materiales adjuntos. */
@RestController
@Validated
public class InscripcionCursoController {
    private static final Set<String> DISPOSICIONES = Set.of("attachment", "inline");

    private final InscripcionCursoService servicio;

    public InscripcionCursoController(InscripcionCursoService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Previsualizar un curso privado mediante código de invitación",
            description = "Requiere sesión activa. Aplica limitación de intentos fallidos (HTTP 429) para evitar enumeración de códigos.",
            tags = {"Inscripciones e invitaciones"})
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Presentación básica del curso privado"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Cuenta no autorizada"),
            @ApiResponse(responseCode = "404", description = "Código de invitación inválido o inexistente"),
            @ApiResponse(responseCode = "409", description = "Invitación revocada/expirada o curso no publicado"),
            @ApiResponse(responseCode = "429", description = "Límite de intentos fallidos excedido")
    })
    @GetMapping("/api/invitaciones/{codigo}")
    public ResponseEntity<PresentacionInvitacionOut> previsualizar(Principal actor,
            @Parameter(description = "Código privado de invitación del curso") @PathVariable String codigo) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.previsualizar(id(actor), codigo));
    }

    @Operation(summary = "Confirmar inscripción privada en un curso mediante código",
            description = "Requiere sesión y CSRF. Devuelve 201 si la inscripción es nueva o 200 si el estudiante ya estaba inscrito.",
            tags = {"Inscripciones e invitaciones"})
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Inscripción creada con cabecera Location"),
            @ApiResponse(responseCode = "200", description = "Inscripción ya existente para el usuario"),
            @ApiResponse(responseCode = "400", description = "Código ausente o formato inválido"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Token CSRF inválido o cuenta no elegible"),
            @ApiResponse(responseCode = "404", description = "Código inválido o inexistente"),
            @ApiResponse(responseCode = "409", description = "Invitación revocada, curso no publicado o docente intentando inscribirse en curso propio"),
            @ApiResponse(responseCode = "429", description = "Límite de intentos fallidos excedido")
    })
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

    @Operation(summary = "Listar cursos privados donde el estudiante está inscrito",
            description = "Devuelve solo inscripciones activas del usuario en sesión sobre cursos publicados.",
            tags = {"Inscripciones e invitaciones"})
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de inscripciones activas"),
            @ApiResponse(responseCode = "400", description = "Parámetros de paginación inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa")
    })
    @GetMapping("/api/me/inscripciones")
    public ResponseEntity<PageDto<InscripcionResumenOut>> misInscripciones(
            Principal actor,
            @Parameter(description = "Búsqueda por nombre de curso") @RequestParam(required = false) String q,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "12") @Min(1) @Max(50) int size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.misInscripciones(id(actor), q, PageRequest.of(page, size)));
    }

    @Operation(summary = "Acceder al detalle de un curso privado inscrito",
            description = "Exige inscripción ACTIVA en curso PUBLICADO. No expone claves de evaluación ni datos de otros estudiantes.",
            tags = {"Inscripciones e invitaciones"})
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Detalle autorizado del curso"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa en el curso"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado o no publicado")
    })
    @GetMapping("/api/me/cursos/{cursoId}")
    public ResponseEntity<CursoEstudianteOut> detalleCurso(Principal actor,
            @Parameter(description = "UUID del curso inscrito") @PathVariable UUID cursoId) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.detalleCursoInscrito(id(actor), cursoId));
    }

    /**
     * Entrega un archivo privado del curso aplicando cabeceras defensivas ({@code nosniff}, {@code no-store}
     * y {@code Content-Security-Policy} adaptada para PDF en modo {@code inline}).
     */
    @Operation(summary = "Descargar o visualizar un archivo privado del curso inscrito",
            description = "Requiere inscripción ACTIVA en curso PUBLICADO. Responde con Cache-Control: no-store, nosniff y CSP estricta.",
            tags = {"Materiales educativos"})
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Archivo binario privado del curso",
                    content = {
                            @Content(mediaType = MediaType.APPLICATION_PDF_VALUE, schema = @Schema(type = "string", format = "binary")),
                            @Content(mediaType = MediaType.IMAGE_PNG_VALUE, schema = @Schema(type = "string", format = "binary")),
                            @Content(mediaType = MediaType.IMAGE_JPEG_VALUE, schema = @Schema(type = "string", format = "binary"))
                    }),
            @ApiResponse(responseCode = "400", description = "Parámetro disposicion inválido (usar attachment o inline)"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa en el curso"),
            @ApiResponse(responseCode = "404", description = "Curso o archivo no encontrado"),
            @ApiResponse(responseCode = "500", description = "Error interno inesperado al leer el archivo privado")
    })
    @GetMapping("/api/me/cursos/{cursoId}/recursos/{recursoId}/archivo")
    public ResponseEntity<Resource> descargarArchivo(
            Principal actor,
            @Parameter(description = "UUID del curso inscrito") @PathVariable UUID cursoId,
            @Parameter(description = "UUID del recurso adjunto") @PathVariable UUID recursoId,
            @Parameter(description = "Modo de entrega: attachment o inline") @RequestParam(defaultValue = "attachment") String disposicion) throws IOException {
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
