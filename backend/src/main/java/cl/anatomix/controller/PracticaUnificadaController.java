package cl.anatomix.controller;

import cl.anatomix.dto.EntregarEvaluacionIn;
import cl.anatomix.dto.GuardarRespuestasIn;
import cl.anatomix.dto.GuardarRespuestasOut;
import cl.anatomix.dto.PracticaUnificadaDtos;
import cl.anatomix.service.PracticaUnificadaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
import java.security.Principal;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

/** Controlador REST estudiantil para la práctica unificada de un curso, con respuestas {@code no-store}. */
@Tag(name = "Prácticas y evaluaciones")
@RestController
@Validated
@RequestMapping("/api/me/cursos/{cursoId}/practica")
public class PracticaUnificadaController {
    private final PracticaUnificadaService servicio;

    public PracticaUnificadaController(PracticaUnificadaService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Consultar resumen e historial de la práctica unificada del curso",
            description = "Requiere inscripción ACTIVA en curso PUBLICADO. Agrega las preguntas de todas las prácticas activas del curso.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Resumen e historial de la práctica unificada"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa en el curso"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado o no publicado")
    })
    @GetMapping("/resumen")
    public ResponseEntity<PracticaUnificadaDtos.ResumenOut> resumen(Principal actor,
            @Parameter(description = "UUID del curso inscrito") @PathVariable UUID cursoId) {
        return okNoStore(servicio.resumen(id(actor), cursoId));
    }

    @Operation(summary = "Iniciar o reanudar la práctica unificada del curso",
            description = "Crea snapshot inmutable de preguntas ordenadas globalmente o reanuda el intento INICIADO sin exponer claves.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Intento activo de práctica unificada"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado o no publicado"),
            @ApiResponse(responseCode = "409", description = "El curso aún no tiene preguntas de práctica o existe conflicto concurrente")
    })
    @PostMapping("/intentos/iniciar")
    public ResponseEntity<PracticaUnificadaDtos.ActivoOut> iniciar(Principal actor,
            @Parameter(description = "UUID del curso inscrito") @PathVariable UUID cursoId) {
        var salida = servicio.iniciarOReanudar(id(actor), cursoId);
        return ResponseEntity.created(
                URI.create("/api/me/cursos/" + cursoId + "/practica/intentos/" + salida.intentoId()))
                .cacheControl(CacheControl.noStore())
                .body(salida);
    }

    @Operation(summary = "Guardar avance de respuestas en la práctica unificada activa",
            description = "Guarda borrador aplicando control optimista de versión (@Version).")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Avance guardado"),
            @ApiResponse(responseCode = "400", description = "Respuestas inválidas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Intento ajeno, sin inscripción activa o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso o intento no encontrados"),
            @ApiResponse(responseCode = "409", description = "Intento ya entregado o conflicto optimista de versión")
    })
    @PutMapping("/intentos/{intentoId}/respuestas")
    public ResponseEntity<GuardarRespuestasOut> guardar(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID del intento activo") @PathVariable UUID intentoId,
            @Valid @RequestBody GuardarRespuestasIn entrada) {
        return okNoStore(servicio.guardarRespuestas(id(actor), cursoId, intentoId, entrada));
    }

    @Operation(summary = "Comprobar una respuesta individual dentro de la práctica del curso",
            description = "Evalúa la respuesta en el servidor, entrega retroalimentación formativa y bloquea cambios posteriores en esa pregunta dentro del intento.")
    @PostMapping("/intentos/{intentoId}/preguntas/{preguntaId}/comprobar")
    public ResponseEntity<PracticaUnificadaDtos.ComprobarPreguntaOut> comprobar(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID del intento activo") @PathVariable UUID intentoId,
            @Parameter(description = "UUID de la pregunta") @PathVariable UUID preguntaId,
            @Valid @RequestBody PracticaUnificadaDtos.ComprobarPreguntaIn entrada) {
        return okNoStore(servicio.comprobarPregunta(id(actor), cursoId, intentoId, preguntaId, entrada));
    }

    @Operation(summary = "Entregar la práctica unificada para corrección global en backend",
            description = "Calcula puntaje y porcentaje global ponderado en servidor y rechaza doble entrega (409).")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Resultado global corregido con retroalimentación"),
            @ApiResponse(responseCode = "400", description = "Respuestas inválidas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Intento ajeno, sin inscripción activa o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso o intento no encontrados"),
            @ApiResponse(responseCode = "409", description = "Intento ya entregado o conflicto concurrente")
    })
    @PostMapping("/intentos/{intentoId}/entregar")
    public ResponseEntity<PracticaUnificadaDtos.ResultadoOut> entregar(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID del intento activo") @PathVariable UUID intentoId,
            @Valid @RequestBody EntregarEvaluacionIn entrada) {
        return okNoStore(servicio.entregar(id(actor), cursoId, intentoId, entrada));
    }

    @Operation(summary = "Consultar resultado global de un intento entregado de práctica unificada")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Resultado detallado del intento entregado"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Intento ajeno o sin inscripción activa"),
            @ApiResponse(responseCode = "404", description = "Curso o intento no encontrados"),
            @ApiResponse(responseCode = "409", description = "El intento todavía no ha sido entregado")
    })
    @GetMapping("/intentos/{intentoId}/resultado")
    public ResponseEntity<PracticaUnificadaDtos.ResultadoOut> resultado(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID del intento entregado") @PathVariable UUID intentoId) {
        return okNoStore(servicio.resultado(id(actor), cursoId, intentoId));
    }

    private <T> ResponseEntity<T> okNoStore(T cuerpo) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(cuerpo);
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }
}
