package cl.anatomix.controller;

import cl.anatomix.dto.EntregarEvaluacionIn;
import cl.anatomix.dto.EvaluacionResumenEstudianteOut;
import cl.anatomix.dto.GuardarRespuestasIn;
import cl.anatomix.dto.GuardarRespuestasOut;
import cl.anatomix.dto.IntentoEvaluacionActivoOut;
import cl.anatomix.dto.IntentoEvaluacionResultadoOut;
import cl.anatomix.service.EvaluacionIntentoService;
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
@Tag(name = "Prácticas y evaluaciones")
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
    @Operation(summary = "Consultar presentación e historial de una actividad pública",
            description = "Requiere sesión activa. Respuesta sin caché con intentos previos propios.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Resumen e historial de intentos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "404", description = "Actividad no encontrada o no publicada")
    })
    @GetMapping("/api/evaluaciones/{actividadId}/resumen")
    public ResponseEntity<EvaluacionResumenEstudianteOut> resumenPublica(
            Principal actor, @Parameter(description = "UUID de la actividad pública") @PathVariable UUID actividadId) {
        return okNoStore(servicio.resumen(id(actor), actividadId, null, false));
    }

    /**
     * Inicia un nuevo intento o reanuda el intento activo del estudiante para una actividad pública.
     *
     * @param actor usuario autenticado que realiza el intento.
     * @param actividadId identificador de la actividad educativa pública.
     * @return respuesta HTTP 201 sin caché con las preguntas sin claves correctas y cabecera {@code Location}.
     */
    @Operation(summary = "Iniciar o reanudar un intento de actividad pública",
            description = "Nunca expone respuestas correctas antes de entregar. Requiere sesión y CSRF.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Intento iniciado o reanudado sin soluciones"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Token CSRF ausente o inválido"),
            @ApiResponse(responseCode = "404", description = "Actividad no encontrada o no publicada"),
            @ApiResponse(responseCode = "409", description = "Límite de intentos alcanzado o actividad sin preguntas")
    })
    @PostMapping("/api/evaluaciones/{actividadId}/intentos/iniciar")
    public ResponseEntity<IntentoEvaluacionActivoOut> iniciar(
            Principal actor, @Parameter(description = "UUID de la actividad pública") @PathVariable UUID actividadId) {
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
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Avance guardado"),
            @ApiResponse(responseCode = "400", description = "Respuestas inválidas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Token CSRF inválido o intento ajeno"),
            @ApiResponse(responseCode = "404", description = "Intento o actividad no encontrados"),
            @ApiResponse(responseCode = "409", description = "Intento ya entregado o conflicto de versión")
    })
    @PutMapping("/api/evaluaciones/{actividadId}/intentos/{intentoId}/respuestas")
    public ResponseEntity<GuardarRespuestasOut> guardarPublica(
            Principal actor,
            @Parameter(description = "UUID de la actividad") @PathVariable UUID actividadId,
            @Parameter(description = "UUID del intento activo") @PathVariable UUID intentoId,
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
    @Operation(summary = "Entregar respuestas de un intento activo de actividad pública",
            description = "Calcula el puntaje de forma determinista en backend y rechaza doble entrega (409).")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Intento calificado con retroalimentación"),
            @ApiResponse(responseCode = "400", description = "Respuestas inválidas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Token CSRF inválido o intento ajeno"),
            @ApiResponse(responseCode = "404", description = "Intento o actividad no encontrados"),
            @ApiResponse(responseCode = "409", description = "Intento ya entregado o conflicto concurrente")
    })
    @PostMapping("/api/evaluaciones/{actividadId}/intentos/{intentoId}/entregar")
    public ResponseEntity<IntentoEvaluacionResultadoOut> entregar(
            Principal actor,
            @Parameter(description = "UUID de la actividad") @PathVariable UUID actividadId,
            @Parameter(description = "UUID del intento activo") @PathVariable UUID intentoId,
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
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Resultado detallado del intento entregado"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "El intento pertenece a otro usuario"),
            @ApiResponse(responseCode = "404", description = "Intento o actividad no encontrados"),
            @ApiResponse(responseCode = "409", description = "El intento todavía no ha sido entregado")
    })
    @GetMapping("/api/evaluaciones/{actividadId}/intentos/{intentoId}/resultado")
    public ResponseEntity<IntentoEvaluacionResultadoOut> resultadoPublica(
            Principal actor,
            @Parameter(description = "UUID de la actividad") @PathVariable UUID actividadId,
            @Parameter(description = "UUID del intento entregado") @PathVariable UUID intentoId) {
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
    @Operation(summary = "Consultar presentación e historial de una práctica del curso",
            description = "Requiere inscripción ACTIVA en curso PUBLICADO.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Resumen e historial de la práctica"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa en el curso"),
            @ApiResponse(responseCode = "404", description = "Curso o práctica no encontrados")
    })
    @GetMapping("/api/me/cursos/{cursoId}/practicas/{actividadId}/resumen")
    public ResponseEntity<EvaluacionResumenEstudianteOut> resumenPracticaCurso(
            Principal actor, @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la práctica") @PathVariable UUID actividadId) {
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
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Intento de práctica iniciado o reanudado"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso o práctica no encontrados"),
            @ApiResponse(responseCode = "409", description = "Práctica sin preguntas o límite de intentos excedido")
    })
    @PostMapping("/api/me/cursos/{cursoId}/practicas/{actividadId}/intentos/iniciar")
    public ResponseEntity<IntentoEvaluacionActivoOut> iniciarPracticaCurso(
            Principal actor, @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la práctica") @PathVariable UUID actividadId) {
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
    @Operation(summary = "Guardar borrador de respuestas de una práctica del curso")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Avance guardado"),
            @ApiResponse(responseCode = "400", description = "Respuestas inválidas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa, intento ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso, práctica o intento no encontrados"),
            @ApiResponse(responseCode = "409", description = "Intento ya entregado o conflicto de versión")
    })
    @PutMapping("/api/me/cursos/{cursoId}/practicas/{actividadId}/intentos/{intentoId}/respuestas")
    public ResponseEntity<GuardarRespuestasOut> guardarPracticaCurso(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la práctica") @PathVariable UUID actividadId,
            @Parameter(description = "UUID del intento activo") @PathVariable UUID intentoId,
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
    @Operation(summary = "Entregar intento activo de práctica del curso")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Práctica corregida en backend"),
            @ApiResponse(responseCode = "400", description = "Respuestas inválidas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa, intento ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso, práctica o intento no encontrados"),
            @ApiResponse(responseCode = "409", description = "Intento ya entregado o conflicto concurrente")
    })
    @PostMapping("/api/me/cursos/{cursoId}/practicas/{actividadId}/intentos/{intentoId}/entregar")
    public ResponseEntity<IntentoEvaluacionResultadoOut> entregarPracticaCurso(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la práctica") @PathVariable UUID actividadId,
            @Parameter(description = "UUID del intento activo") @PathVariable UUID intentoId,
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
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Resultado detallado del intento"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa o intento ajeno"),
            @ApiResponse(responseCode = "404", description = "Curso, práctica o intento no encontrados"),
            @ApiResponse(responseCode = "409", description = "El intento aún no ha sido entregado")
    })
    @GetMapping("/api/me/cursos/{cursoId}/practicas/{actividadId}/intentos/{intentoId}/resultado")
    public ResponseEntity<IntentoEvaluacionResultadoOut> resultadoPracticaCurso(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la práctica") @PathVariable UUID actividadId,
            @Parameter(description = "UUID del intento entregado") @PathVariable UUID intentoId) {
        return okNoStore(servicio.resultado(id(actor), actividadId, intentoId, cursoId));
    }

    /**
     * Consulta la presentación e historial del examen final de un curso en el que el estudiante está inscrito.
     *
     * @param actor usuario autenticado inscrito en el curso.
     * @param cursoId identificador del curso.
     * @return respuesta HTTP 200 sin caché con el resumen del examen final.
     */
    @Operation(summary = "Consultar presentación e historial del examen final del curso",
            description = "Requiere inscripción ACTIVA en curso PUBLICADO.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Resumen e historial del examen final"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa en el curso"),
            @ApiResponse(responseCode = "404", description = "Curso o examen final no disponibles")
    })
    @GetMapping("/api/me/cursos/{cursoId}/examen/resumen")
    public ResponseEntity<EvaluacionResumenEstudianteOut> resumenExamenCurso(
            Principal actor, @Parameter(description = "UUID del curso") @PathVariable UUID cursoId) {
        return okNoStore(servicio.resumenExamenCurso(id(actor), cursoId));
    }

    /**
     * Inicia o reanuda el intento del examen final de un curso inscrito.
     *
     * @param actor usuario autenticado inscrito en el curso.
     * @param cursoId identificador del curso.
     * @return respuesta HTTP 201 sin caché con el intento activo del examen y cabecera {@code Location}.
     */
    @Operation(summary = "Iniciar o reanudar el examen final de un curso inscrito",
            description = "Respeta el máximo de intentos y límite de tiempo configurados por el docente sin revelar claves.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Intento de examen iniciado o reanudado"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso o examen final no encontrados"),
            @ApiResponse(responseCode = "409", description = "Intentos agotados o examen no disponible")
    })
    @PostMapping("/api/me/cursos/{cursoId}/examen/intentos/iniciar")
    public ResponseEntity<IntentoEvaluacionActivoOut> iniciarExamenCurso(
            Principal actor, @Parameter(description = "UUID del curso") @PathVariable UUID cursoId) {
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
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Respuestas parciales guardadas"),
            @ApiResponse(responseCode = "400", description = "Respuestas inválidas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa, intento ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso, examen o intento no encontrados"),
            @ApiResponse(responseCode = "409", description = "Intento cerrado, tiempo vencido o conflicto de versión")
    })
    @PutMapping("/api/me/cursos/{cursoId}/examen/{actividadId}/intentos/{intentoId}/respuestas")
    public ResponseEntity<GuardarRespuestasOut> guardarExamenCurso(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la actividad de examen") @PathVariable UUID actividadId,
            @Parameter(description = "UUID del intento activo") @PathVariable UUID intentoId,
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
    @Operation(summary = "Entregar el examen final del curso para corrección en backend")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Examen final calificado"),
            @ApiResponse(responseCode = "400", description = "Respuestas inválidas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa, intento ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso, examen o intento no encontrados"),
            @ApiResponse(responseCode = "409", description = "Intento ya entregado o conflicto concurrente")
    })
    @PostMapping("/api/me/cursos/{cursoId}/examen/{actividadId}/intentos/{intentoId}/entregar")
    public ResponseEntity<IntentoEvaluacionResultadoOut> entregarExamenCurso(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la actividad de examen") @PathVariable UUID actividadId,
            @Parameter(description = "UUID del intento activo") @PathVariable UUID intentoId,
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
    @Operation(summary = "Consultar resultado de un intento entregado del examen final")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Resultado y retroalimentación del examen final"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin inscripción activa o intento ajeno"),
            @ApiResponse(responseCode = "404", description = "Curso, examen o intento no encontrados"),
            @ApiResponse(responseCode = "409", description = "El intento aún no ha sido entregado")
    })
    @GetMapping("/api/me/cursos/{cursoId}/examen/{actividadId}/intentos/{intentoId}/resultado")
    public ResponseEntity<IntentoEvaluacionResultadoOut> resultadoExamenCurso(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la actividad de examen") @PathVariable UUID actividadId,
            @Parameter(description = "UUID del intento entregado") @PathVariable UUID intentoId) {
        return okNoStore(servicio.resultado(id(actor), actividadId, intentoId, cursoId));
    }

    private <T> ResponseEntity<T> okNoStore(T cuerpo) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(cuerpo);
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }
}
