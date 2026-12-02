package cl.anatomix.controller;

import cl.anatomix.dto.EntregarEvaluacionIn;
import cl.anatomix.dto.GuardarRespuestasIn;
import cl.anatomix.dto.GuardarRespuestasOut;
import cl.anatomix.dto.PracticaUnificadaDtos;
import cl.anatomix.service.PracticaUnificadaService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import java.net.URI;
import java.security.Principal;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

/**
 * Controlador REST del módulo estudiantil para la práctica unificada de un curso.
 *
 * <p>Expone el ciclo completo de intento (resumen, inicio/reanudación, guardado parcial, entrega
 * y consulta de resultado) bajo {@code /api/me/cursos/{cursoId}/practica}, accesible solo a
 * usuarios autenticados con inscripción verificada en {@link PracticaUnificadaService} y siempre
 * con {@code Cache-Control: no-store}.
 */
@RestController
@Validated
@RequestMapping("/api/me/cursos/{cursoId}/practica")
public class PracticaUnificadaController {
    private final PracticaUnificadaService servicio;

    public PracticaUnificadaController(PracticaUnificadaService servicio) {
        this.servicio = servicio;
    }

    /**
     * Consulta el resumen e historial de intentos de la práctica unificada de un curso.
     *
     * @param actor usuario autenticado inscrito en el curso.
     * @param cursoId identificador del curso.
     * @return respuesta HTTP 200 sin caché con el resumen e historial del estudiante.
     */
    @Operation(summary = "Consultar resumen e historial de la práctica unificada del curso")
    @GetMapping("/resumen")
    public ResponseEntity<PracticaUnificadaDtos.ResumenOut> resumen(Principal actor, @PathVariable UUID cursoId) {
        return okNoStore(servicio.resumen(id(actor), cursoId));
    }

    /**
     * Inicia un nuevo intento de práctica unificada o reanuda el intento activo sin exponer respuestas correctas.
     *
     * @param actor usuario autenticado inscrito en el curso.
     * @param cursoId identificador del curso.
     * @return respuesta HTTP 201 sin caché con el intento activo y cabecera {@code Location}.
     */
    @Operation(summary = "Iniciar o reanudar la práctica unificada del curso sin exponer soluciones")
    @PostMapping("/intentos/iniciar")
    public ResponseEntity<PracticaUnificadaDtos.ActivoOut> iniciar(Principal actor, @PathVariable UUID cursoId) {
        var salida = servicio.iniciarOReanudar(id(actor), cursoId);
        return ResponseEntity.created(
                URI.create("/api/me/cursos/" + cursoId + "/practica/intentos/" + salida.intentoId()))
                .cacheControl(CacheControl.noStore())
                .body(salida);
    }

    /**
     * Guarda el avance parcial de respuestas en un intento activo de práctica unificada.
     *
     * @param actor usuario autenticado propietario del intento.
     * @param cursoId identificador del curso.
     * @param intentoId identificador del intento en curso.
     * @param entrada respuestas parciales validadas.
     * @return respuesta HTTP 200 sin caché con confirmación de guardado.
     */
    @Operation(summary = "Guardar avance de respuestas en la práctica unificada activa")
    @PutMapping("/intentos/{intentoId}/respuestas")
    public ResponseEntity<GuardarRespuestasOut> guardar(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID intentoId,
            @Valid @RequestBody GuardarRespuestasIn entrada) {
        return okNoStore(servicio.guardarRespuestas(id(actor), cursoId, intentoId, entrada));
    }

    /**
     * Entrega un intento activo de práctica unificada para su corrección global en backend.
     *
     * @param actor usuario autenticado propietario del intento.
     * @param cursoId identificador del curso.
     * @param intentoId identificador del intento en curso.
     * @param entrada respuestas finales validadas.
     * @return respuesta HTTP 200 sin caché con el resultado global y retroalimentación.
     */
    @Operation(summary = "Entregar la práctica unificada para corrección determinista global en backend")
    @PostMapping("/intentos/{intentoId}/entregar")
    public ResponseEntity<PracticaUnificadaDtos.ResultadoOut> entregar(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID intentoId,
            @Valid @RequestBody EntregarEvaluacionIn entrada) {
        return okNoStore(servicio.entregar(id(actor), cursoId, intentoId, entrada));
    }

    /**
     * Consulta el resultado global de un intento ya entregado de práctica unificada.
     *
     * @param actor usuario autenticado propietario del intento.
     * @param cursoId identificador del curso.
     * @param intentoId identificador del intento entregado.
     * @return respuesta HTTP 200 sin caché con el resultado del intento.
     */
    @Operation(summary = "Consultar el resultado global de un intento entregado de práctica unificada")
    @GetMapping("/intentos/{intentoId}/resultado")
    public ResponseEntity<PracticaUnificadaDtos.ResultadoOut> resultado(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID intentoId) {
        return okNoStore(servicio.resultado(id(actor), cursoId, intentoId));
    }

    private <T> ResponseEntity<T> okNoStore(T cuerpo) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(cuerpo);
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }
}
