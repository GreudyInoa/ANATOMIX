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

/**
 * Controlador REST del módulo estudiantil para inscripciones por código de invitación y acceso
 * autenticado a cursos privados.
 *
 * <p>Gestiona previsualización de invitaciones, registro de inscripciones, consulta del curso
 * inscrito y entrega segura de archivos adjuntos con cabeceras {@code Cache-Control: no-store},
 * {@code X-Content-Type-Options: nosniff} y {@code Content-Security-Policy}. Delega las reglas
 * de validez de códigos, límites de intentos e inscripción activa en {@link InscripcionCursoService}.
 */
@RestController
@Validated
public class InscripcionCursoController {
    private static final Set<String> DISPOSICIONES = Set.of("attachment", "inline");

    private final InscripcionCursoService servicio;

    public InscripcionCursoController(InscripcionCursoService servicio) {
        this.servicio = servicio;
    }

    /**
     * Consulta la presentación básica de un curso privado a partir de su código de invitación.
     *
     * @param actor usuario autenticado que consulta el código.
     * @param codigo código de invitación del curso.
     * @return respuesta HTTP 200 sin caché con la presentación básica del curso.
     */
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

    /**
     * Confirma la inscripción del usuario autenticado en un curso privado publicado mediante código.
     *
     * @param actor usuario autenticado que solicita inscribirse.
     * @param entrada carga útil validada con el código de invitación.
     * @return respuesta HTTP 201 con {@code Location} si la inscripción es nueva, o HTTP 200 si ya existía, ambas sin caché.
     */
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

    /**
     * Lista paginadamente los cursos privados publicados en los que el estudiante tiene inscripción activa.
     *
     * @param actor usuario autenticado.
     * @param q término opcional de búsqueda sobre los cursos inscritos.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @return respuesta HTTP 200 sin caché con la página de inscripciones.
     */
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

    /**
     * Consulta la vista completa de un curso privado en el que el estudiante está inscrito.
     *
     * @param actor usuario autenticado inscrito en el curso.
     * @param cursoId identificador del curso.
     * @return respuesta HTTP 200 sin caché con el contenido autorizado del curso.
     */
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
     * Entrega un archivo privado de un curso inscrito para visualización en línea o descarga adjunta.
     *
     * <p>Aplica cabeceras defensivas ({@code nosniff}, {@code no-store} y {@code Content-Security-Policy}
     * adaptada cuando el recurso es PDF en modo {@code inline}).
     *
     * @param actor usuario autenticado inscrito en el curso.
     * @param cursoId identificador del curso.
     * @param recursoId identificador del recurso adjunto.
     * @param disposicion modo de entrega admitido: {@code attachment} o {@code inline}.
     * @return respuesta HTTP 200 con el flujo binario del archivo y metadatos HTTP seguros.
     * @throws IOException si falla la lectura de longitud del recurso subyacente.
     * @throws ResponseStatusException con estado 400 si {@code disposicion} no es {@code attachment} ni {@code inline}.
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
