package cl.anatomix.controller;

import cl.anatomix.dto.EntregarEvaluacionIn;
import cl.anatomix.dto.EvaluacionResumenEstudianteOut;
import cl.anatomix.dto.GuardarRespuestasIn;
import cl.anatomix.dto.GuardarRespuestasOut;
import cl.anatomix.dto.IntentoEvaluacionActivoOut;
import cl.anatomix.dto.IntentoEvaluacionResultadoOut;
import cl.anatomix.service.EvaluacionIntentoService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import java.net.URI;
import java.security.Principal;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Validated
public class EvaluacionIntentoController {
    private final EvaluacionIntentoService servicio;

    public EvaluacionIntentoController(EvaluacionIntentoService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Consultar presentación e historial de una actividad pública")
    @GetMapping("/api/evaluaciones/{actividadId}/resumen")
    public ResponseEntity<EvaluacionResumenEstudianteOut> resumenPublica(
            Principal actor, @PathVariable UUID actividadId) {
        return okNoStore(servicio.resumen(id(actor), actividadId, null, false));
    }

    @Operation(summary = "Iniciar o reanudar un intento de actividad pública sin exponer soluciones")
    @PostMapping("/api/evaluaciones/{actividadId}/intentos/iniciar")
    public ResponseEntity<IntentoEvaluacionActivoOut> iniciar(
            Principal actor, @PathVariable UUID actividadId) {
        IntentoEvaluacionActivoOut salida = servicio.iniciarOReanudar(id(actor), actividadId, null, false);
        return ResponseEntity.created(
                URI.create("/api/evaluaciones/" + actividadId + "/intentos/" + salida.intentoId()))
                .cacheControl(CacheControl.noStore())
                .body(salida);
    }

    @Operation(summary = "Guardar borrador de respuestas de un intento activo de actividad pública")
    @PutMapping("/api/evaluaciones/{actividadId}/intentos/{intentoId}/respuestas")
    public ResponseEntity<GuardarRespuestasOut> guardarPublica(
            Principal actor,
            @PathVariable UUID actividadId,
            @PathVariable UUID intentoId,
            @Valid @RequestBody GuardarRespuestasIn entrada) {
        return okNoStore(servicio.guardarRespuestas(id(actor), actividadId, intentoId, null, entrada));
    }

    @Operation(summary = "Entregar respuestas de un intento activo para corrección determinista en backend")
    @PostMapping("/api/evaluaciones/{actividadId}/intentos/{intentoId}/entregar")
    public ResponseEntity<IntentoEvaluacionResultadoOut> entregar(
            Principal actor,
            @PathVariable UUID actividadId,
            @PathVariable UUID intentoId,
            @Valid @RequestBody EntregarEvaluacionIn entrada) {
        return okNoStore(servicio.entregarEnContexto(id(actor), actividadId, intentoId, null, entrada));
    }

    @Operation(summary = "Consultar resultado de un intento entregado de actividad pública")
    @GetMapping("/api/evaluaciones/{actividadId}/intentos/{intentoId}/resultado")
    public ResponseEntity<IntentoEvaluacionResultadoOut> resultadoPublica(
            Principal actor,
            @PathVariable UUID actividadId,
            @PathVariable UUID intentoId) {
        return okNoStore(servicio.resultado(id(actor), actividadId, intentoId, null));
    }

    @Operation(summary = "Consultar presentación e historial de una práctica dentro de un curso inscrito")
    @GetMapping("/api/me/cursos/{cursoId}/practicas/{actividadId}/resumen")
    public ResponseEntity<EvaluacionResumenEstudianteOut> resumenPracticaCurso(
            Principal actor, @PathVariable UUID cursoId, @PathVariable UUID actividadId) {
        return okNoStore(servicio.resumen(id(actor), actividadId, cursoId, false));
    }

    @Operation(summary = "Iniciar o reanudar una práctica dentro de un curso inscrito")
    @PostMapping("/api/me/cursos/{cursoId}/practicas/{actividadId}/intentos/iniciar")
    public ResponseEntity<IntentoEvaluacionActivoOut> iniciarPracticaCurso(
            Principal actor, @PathVariable UUID cursoId, @PathVariable UUID actividadId) {
        IntentoEvaluacionActivoOut salida = servicio.iniciarOReanudar(id(actor), actividadId, cursoId, false);
        return ResponseEntity.created(
                URI.create("/api/me/cursos/" + cursoId + "/practicas/" + actividadId + "/intentos/" + salida.intentoId()))
                .cacheControl(CacheControl.noStore())
                .body(salida);
    }

    @Operation(summary = "Guardar borrador de respuestas de una práctica activa del curso")
    @PutMapping("/api/me/cursos/{cursoId}/practicas/{actividadId}/intentos/{intentoId}/respuestas")
    public ResponseEntity<GuardarRespuestasOut> guardarPracticaCurso(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID actividadId,
            @PathVariable UUID intentoId,
            @Valid @RequestBody GuardarRespuestasIn entrada) {
        return okNoStore(servicio.guardarRespuestas(id(actor), actividadId, intentoId, cursoId, entrada));
    }

    @Operation(summary = "Entregar intento activo de práctica del curso para corrección en backend")
    @PostMapping("/api/me/cursos/{cursoId}/practicas/{actividadId}/intentos/{intentoId}/entregar")
    public ResponseEntity<IntentoEvaluacionResultadoOut> entregarPracticaCurso(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID actividadId,
            @PathVariable UUID intentoId,
            @Valid @RequestBody EntregarEvaluacionIn entrada) {
        return okNoStore(servicio.entregarEnContexto(id(actor), actividadId, intentoId, cursoId, entrada));
    }

    @Operation(summary = "Consultar resultado de un intento entregado de práctica del curso")
    @GetMapping("/api/me/cursos/{cursoId}/practicas/{actividadId}/intentos/{intentoId}/resultado")
    public ResponseEntity<IntentoEvaluacionResultadoOut> resultadoPracticaCurso(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID actividadId,
            @PathVariable UUID intentoId) {
        return okNoStore(servicio.resultado(id(actor), actividadId, intentoId, cursoId));
    }

    @Operation(summary = "Consultar presentación e historial del examen final de un curso inscrito")
    @GetMapping("/api/me/cursos/{cursoId}/examen/resumen")
    public ResponseEntity<EvaluacionResumenEstudianteOut> resumenExamenCurso(
            Principal actor, @PathVariable UUID cursoId) {
        return okNoStore(servicio.resumenExamenCurso(id(actor), cursoId));
    }

    @Operation(summary = "Iniciar o reanudar el examen final de un curso inscrito")
    @PostMapping("/api/me/cursos/{cursoId}/examen/intentos/iniciar")
    public ResponseEntity<IntentoEvaluacionActivoOut> iniciarExamenCurso(
            Principal actor, @PathVariable UUID cursoId) {
        IntentoEvaluacionActivoOut salida = servicio.iniciarOReanudarExamenCurso(id(actor), cursoId);
        return ResponseEntity.created(
                URI.create("/api/me/cursos/" + cursoId + "/examen/intentos/" + salida.intentoId()))
                .cacheControl(CacheControl.noStore())
                .body(salida);
    }

    @Operation(summary = "Guardar respuestas en curso del examen final del curso")
    @PutMapping("/api/me/cursos/{cursoId}/examen/{actividadId}/intentos/{intentoId}/respuestas")
    public ResponseEntity<GuardarRespuestasOut> guardarExamenCurso(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID actividadId,
            @PathVariable UUID intentoId,
            @Valid @RequestBody GuardarRespuestasIn entrada) {
        return okNoStore(servicio.guardarRespuestas(id(actor), actividadId, intentoId, cursoId, entrada));
    }

    @Operation(summary = "Entregar el examen final del curso para corrección determinista en backend")
    @PostMapping("/api/me/cursos/{cursoId}/examen/{actividadId}/intentos/{intentoId}/entregar")
    public ResponseEntity<IntentoEvaluacionResultadoOut> entregarExamenCurso(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID actividadId,
            @PathVariable UUID intentoId,
            @Valid @RequestBody EntregarEvaluacionIn entrada) {
        return okNoStore(servicio.entregarEnContexto(id(actor), actividadId, intentoId, cursoId, entrada));
    }

    @Operation(summary = "Consultar resultado de un intento entregado del examen final del curso")
    @GetMapping("/api/me/cursos/{cursoId}/examen/{actividadId}/intentos/{intentoId}/resultado")
    public ResponseEntity<IntentoEvaluacionResultadoOut> resultadoExamenCurso(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID actividadId,
            @PathVariable UUID intentoId) {
        return okNoStore(servicio.resultado(id(actor), actividadId, intentoId, cursoId));
    }

    private <T> ResponseEntity<T> okNoStore(T cuerpo) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(cuerpo);
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }
}
