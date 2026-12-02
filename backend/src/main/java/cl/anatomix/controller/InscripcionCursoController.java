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
    @Operation(summary = "Consultar la presentación básica de un curso privado mediante código de invitación")
    @GetMapping("/api/invitaciones/{codigo}")
    public ResponseEntity<PresentacionInvitacionOut> previsualizar(Principal actor, @PathVariable String codigo) {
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

    /**
     * Lista paginadamente los cursos privados publicados en los que el estudiante tiene inscripción activa.
     *
     * @param actor usuario autenticado.
     * @param q término opcional de búsqueda sobre los cursos inscritos.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @return respuesta HTTP 200 sin caché con la página de inscripciones.
     */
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

    /**
     * Consulta la vista completa de un curso privado en el que el estudiante está inscrito.
     *
     * @param actor usuario autenticado inscrito en el curso.
     * @param cursoId identificador del curso.
     * @return respuesta HTTP 200 sin caché con el contenido autorizado del curso.
     */
    @Operation(summary = "Acceder al curso privado autorizado del estudiante inscrito")
    @GetMapping("/api/me/cursos/{cursoId}")
    public ResponseEntity<CursoEstudianteOut> detalleCurso(Principal actor, @PathVariable UUID cursoId) {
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
