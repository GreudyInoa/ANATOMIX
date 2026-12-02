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

/**
 * Controlador REST del módulo de evaluación estudiantil para gestionar intentos de actividades
 * públicas, prácticas de curso y exámenes finales de curso.
 *
 * <p>Todos los endpoints requieren autenticación en {@code SeguridadHttp} y responden con
 * {@code Cache-Control: no-store} para evitar el almacenamiento en caché de preguntas activas o
 * resultados. Delega la verificación de inscripción, reglas de intentos y corrección determinista
 * en {@link EvaluacionIntentoService}.
 */
@RestController
@Validated
public class EvaluacionIntentoController {
    private final EvaluacionIntentoService servicio;

    public EvaluacionIntentoController(EvaluacionIntentoService servicio) {
        this.servicio = servicio;
    }

    /**
     * Consulta la presentación y el historial de intentos del estudiante para una actividad pública.
     *
     * @param actor usuario autenticado que consulta la evaluación.
     * @param actividadId identificador de la actividad educativa pública.
     * @return respuesta HTTP 200 sin caché con el resumen e historial del estudiante.
     */
    @Operation(summary = "Consultar presentación e historial de una actividad pública")
    @GetMapping("/api/evaluaciones/{actividadId}/resumen")
    public ResponseEntity<EvaluacionResumenEstudianteOut> resumenPublica(
            Principal actor, @PathVariable UUID actividadId) {
        return okNoStore(servicio.resumen(id(actor), actividadId, null, false));
    }

    /**
     * Inicia un nuevo intento o reanuda el intento activo del estudiante para una actividad pública.
     *
     * @param actor usuario autenticado que realiza el intento.
     * @param actividadId identificador de la actividad educativa pública.
     * @return respuesta HTTP 201 sin caché con las preguntas sin claves correctas y cabecera {@code Location}.
     */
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

    /**
     * Guarda temporalmente las respuestas en borrador de un intento activo de actividad pública.
     *
     * @param actor usuario autenticado propietario del intento.
     * @param actividadId identificador de la actividad educativa pública.
     * @param intentoId identificador del intento en curso.
     * @param entrada conjunto validado de respuestas parciales.
     * @return respuesta HTTP 200 sin caché con el estado del guardado.
     */
    @Operation(summary = "Guardar borrador de respuestas de un intento activo de actividad pública")
    @PutMapping("/api/evaluaciones/{actividadId}/intentos/{intentoId}/respuestas")
    public ResponseEntity<GuardarRespuestasOut> guardarPublica(
            Principal actor,
            @PathVariable UUID actividadId,
            @PathVariable UUID intentoId,
            @Valid @RequestBody GuardarRespuestasIn entrada) {
        return okNoStore(servicio.guardarRespuestas(id(actor), actividadId, intentoId, null, entrada));
    }

    /**
     * Entrega un intento activo de actividad pública para su corrección y puntuación en el servidor.
     *
     * @param actor usuario autenticado propietario del intento.
     * @param actividadId identificador de la actividad educativa pública.
     * @param intentoId identificador del intento en curso.
     * @param entrada respuestas finales validadas para evaluación.
     * @return respuesta HTTP 200 sin caché con el resultado corregido y retroalimentación.
     */
    @Operation(summary = "Entregar respuestas de un intento activo para corrección determinista en backend")
    @PostMapping("/api/evaluaciones/{actividadId}/intentos/{intentoId}/entregar")
    public ResponseEntity<IntentoEvaluacionResultadoOut> entregar(
            Principal actor,
            @PathVariable UUID actividadId,
            @PathVariable UUID intentoId,
            @Valid @RequestBody EntregarEvaluacionIn entrada) {
        return okNoStore(servicio.entregarEnContexto(id(actor), actividadId, intentoId, null, entrada));
    }

    /**
     * Consulta el resultado detallado de un intento ya entregado de una actividad pública.
     *
     * @param actor usuario autenticado propietario del intento.
     * @param actividadId identificador de la actividad educativa pública.
     * @param intentoId identificador del intento entregado.
     * @return respuesta HTTP 200 sin caché con el resultado y detalle por pregunta.
     */
    @Operation(summary = "Consultar resultado de un intento entregado de actividad pública")
    @GetMapping("/api/evaluaciones/{actividadId}/intentos/{intentoId}/resultado")
    public ResponseEntity<IntentoEvaluacionResultadoOut> resultadoPublica(
            Principal actor,
            @PathVariable UUID actividadId,
            @PathVariable UUID intentoId) {
        return okNoStore(servicio.resultado(id(actor), actividadId, intentoId, null));
    }

    /**
     * Consulta la presentación e historial de una práctica asociada a un curso en el que el usuario está inscrito.
     *
     * @param actor usuario autenticado inscrito en el curso.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la práctica vinculada al curso.
     * @return respuesta HTTP 200 sin caché con el resumen e historial de intentos.
     */
    @Operation(summary = "Consultar presentación e historial de una práctica dentro de un curso inscrito")
    @GetMapping("/api/me/cursos/{cursoId}/practicas/{actividadId}/resumen")
    public ResponseEntity<EvaluacionResumenEstudianteOut> resumenPracticaCurso(
            Principal actor, @PathVariable UUID cursoId, @PathVariable UUID actividadId) {
        return okNoStore(servicio.resumen(id(actor), actividadId, cursoId, false));
    }

    /**
     * Inicia o reanuda un intento de práctica dentro de un curso inscrito.
     *
     * @param actor usuario autenticado inscrito en el curso.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la práctica del curso.
     * @return respuesta HTTP 201 sin caché con el intento activo sin soluciones y cabecera {@code Location}.
     */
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

    /**
     * Guarda el borrador de respuestas de un intento activo de práctica dentro de un curso.
     *
     * @param actor usuario autenticado propietario del intento.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la práctica del curso.
     * @param intentoId identificador del intento activo.
     * @param entrada respuestas parciales validadas.
     * @return respuesta HTTP 200 sin caché con confirmación de guardado.
     */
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

    /**
     * Entrega un intento activo de práctica de curso para su corrección en backend.
     *
     * @param actor usuario autenticado propietario del intento.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la práctica del curso.
     * @param intentoId identificador del intento activo.
     * @param entrada respuestas finales validadas.
     * @return respuesta HTTP 200 sin caché con el resultado corregido.
     */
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

    /**
     * Consulta el resultado de un intento entregado de práctica dentro de un curso.
     *
     * @param actor usuario autenticado propietario del intento.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la práctica del curso.
     * @param intentoId identificador del intento entregado.
     * @return respuesta HTTP 200 sin caché con el resultado del intento.
     */
    @Operation(summary = "Consultar resultado de un intento entregado de práctica del curso")
    @GetMapping("/api/me/cursos/{cursoId}/practicas/{actividadId}/intentos/{intentoId}/resultado")
    public ResponseEntity<IntentoEvaluacionResultadoOut> resultadoPracticaCurso(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID actividadId,
            @PathVariable UUID intentoId) {
        return okNoStore(servicio.resultado(id(actor), actividadId, intentoId, cursoId));
    }

    /**
     * Consulta la presentación e historial del examen final de un curso en el que el estudiante está inscrito.
     *
     * @param actor usuario autenticado inscrito en el curso.
     * @param cursoId identificador del curso.
     * @return respuesta HTTP 200 sin caché con el resumen del examen final.
     */
    @Operation(summary = "Consultar presentación e historial del examen final de un curso inscrito")
    @GetMapping("/api/me/cursos/{cursoId}/examen/resumen")
    public ResponseEntity<EvaluacionResumenEstudianteOut> resumenExamenCurso(
            Principal actor, @PathVariable UUID cursoId) {
        return okNoStore(servicio.resumenExamenCurso(id(actor), cursoId));
    }

    /**
     * Inicia o reanuda el intento del examen final de un curso inscrito.
     *
     * @param actor usuario autenticado inscrito en el curso.
     * @param cursoId identificador del curso.
     * @return respuesta HTTP 201 sin caché con el intento activo del examen y cabecera {@code Location}.
     */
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

    /**
     * Guarda las respuestas en borrador de un intento activo del examen final del curso.
     *
     * @param actor usuario autenticado propietario del intento.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la actividad de examen.
     * @param intentoId identificador del intento activo.
     * @param entrada respuestas parciales validadas.
     * @return respuesta HTTP 200 sin caché con el estado del guardado.
     */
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

    /**
     * Entrega el intento activo del examen final del curso para su calificación en backend.
     *
     * @param actor usuario autenticado propietario del intento.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la actividad de examen.
     * @param intentoId identificador del intento activo.
     * @param entrada respuestas finales validadas.
     * @return respuesta HTTP 200 sin caché con el resultado corregido del examen.
     */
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

    /**
     * Consulta el resultado de un intento entregado del examen final de un curso.
     *
     * @param actor usuario autenticado propietario del intento.
     * @param cursoId identificador del curso.
     * @param actividadId identificador de la actividad de examen.
     * @param intentoId identificador del intento entregado.
     * @return respuesta HTTP 200 sin caché con el resultado y retroalimentación del examen.
     */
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
