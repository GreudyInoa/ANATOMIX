package cl.anatomix.controller;

import cl.anatomix.dto.ExamenConfigIn;
import cl.anatomix.dto.ExamenCursoOut;
import cl.anatomix.dto.PreguntaExamenUpdateIn;
import cl.anatomix.dto.PreguntaMotorIn;
import cl.anatomix.dto.ReordenarExamenPreguntasIn;
import cl.anatomix.service.ExamenCursoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
import java.security.Principal;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Controlador REST del módulo docente para configurar el examen final de un curso privado.
 *
 * <p>Expone bajo {@code /api/docente/cursos/{cursoId}/examen} (protegido por autoridad
 * {@code DOCENTE}) la configuración, gestión de preguntas del motor común, reordenamiento y
 * cierre de configuración del examen, delegando propiedad y concurrencia en {@link ExamenCursoService}.
 */
@Tag(name = "Prácticas y evaluaciones")
@RestController
@Validated
@RequestMapping("/api/docente/cursos/{cursoId}/examen")
public class ExamenCursoController {
    private final ExamenCursoService servicio;

    public ExamenCursoController(ExamenCursoService servicio) {
        this.servicio = servicio;
    }

    /**
     * Consulta la configuración actual y las preguntas del examen final del curso.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @return configuración completa del examen final.
     */
    @Operation(summary = "Consultar configuración y preguntas del examen final",
            description = "Requiere autoridad DOCENTE y propiedad del curso.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Configuración y banco de preguntas del examen final"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE o curso ajeno"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado")
    })
    @GetMapping
    public ExamenCursoOut obtener(Principal actor, @Parameter(description = "UUID del curso") @PathVariable UUID cursoId) {
        return servicio.obtener(id(actor), cursoId);
    }

    /**
     * Crea o actualiza los parámetros de configuración del examen final del curso.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param entrada parámetros validados del examen.
     * @return estado actualizado del examen final.
     */
    @Operation(summary = "Crear o actualizar configuración del examen final",
            description = "Requiere autoridad DOCENTE, propiedad del curso y CSRF.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Configuración del examen actualizada"),
            @ApiResponse(responseCode = "400", description = "Parámetros de tiempo, intentos o aprobación inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado"),
            @ApiResponse(responseCode = "409", description = "Conflicto de versión o estado")
    })
    @PutMapping
    public ExamenCursoOut guardarConfiguracion(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Valid @RequestBody ExamenConfigIn entrada) {
        return servicio.guardarConfiguracion(id(actor), cursoId, entrada);
    }

    /**
     * Agrega una nueva pregunta del motor común al examen final del curso.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param entrada definición validada de la pregunta.
     * @return respuesta HTTP 201 con cabecera {@code Location} y el examen actualizado.
     */
    @Operation(summary = "Agregar una pregunta del motor común al examen final")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Pregunta agregada al examen final"),
            @ApiResponse(responseCode = "400", description = "Pregunta u opciones inválidas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado"),
            @ApiResponse(responseCode = "409", description = "Conflicto de estado o concurrencia")
    })
    @PostMapping("/preguntas")
    public ResponseEntity<ExamenCursoOut> agregarPregunta(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Valid @RequestBody PreguntaMotorIn entrada) {
        ExamenCursoOut salida = servicio.agregarPregunta(id(actor), cursoId, entrada);
        return ResponseEntity.created(URI.create("/api/docente/cursos/" + cursoId + "/examen")).body(salida);
    }

    /**
     * Edita una pregunta existente del examen final aplicando control de versión.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param preguntaId identificador de la pregunta a editar.
     * @param entrada nuevos datos y versión esperada.
     * @return examen final actualizado.
     */
    @Operation(summary = "Editar una pregunta del examen final con control de versión")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Pregunta actualizada"),
            @ApiResponse(responseCode = "400", description = "Datos inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso o pregunta no encontrados"),
            @ApiResponse(responseCode = "409", description = "Versión obsoleta o estado no editable")
    })
    @PutMapping("/preguntas/{preguntaId}")
    public ExamenCursoOut editarPregunta(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la pregunta") @PathVariable UUID preguntaId,
            @Valid @RequestBody PreguntaExamenUpdateIn entrada) {
        return servicio.editarPregunta(id(actor), cursoId, preguntaId, entrada);
    }

    /**
     * Elimina una pregunta del examen final y normaliza el orden de las restantes.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param preguntaId identificador de la pregunta a eliminar.
     * @param version versión esperada del examen para control optimista.
     * @return examen final actualizado tras la eliminación.
     */
    @Operation(summary = "Eliminar una pregunta del examen final y normalizar el orden")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Pregunta eliminada y orden normalizado"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso o pregunta no encontrados"),
            @ApiResponse(responseCode = "409", description = "Conflicto de versión o examen con entregas")
    })
    @DeleteMapping("/preguntas/{preguntaId}")
    public ExamenCursoOut eliminarPregunta(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Parameter(description = "UUID de la pregunta") @PathVariable UUID preguntaId,
            @Parameter(description = "Versión optimista esperada") @RequestParam long version) {
        return servicio.eliminarPregunta(id(actor), cursoId, preguntaId, version);
    }

    /**
     * Persiste el nuevo orden completo de las preguntas del examen final.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param entrada secuencia completa de identificadores y versión esperada.
     * @return examen final con el nuevo orden aplicado.
     */
    @Operation(summary = "Reordenar preguntas del examen final")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Nuevo orden de preguntas persistido"),
            @ApiResponse(responseCode = "400", description = "Lista de preguntas inválida o incompleta"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado"),
            @ApiResponse(responseCode = "409", description = "Conflicto de versión optimista")
    })
    @PutMapping("/preguntas/orden")
    public ExamenCursoOut reordenarPreguntas(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Valid @RequestBody ReordenarExamenPreguntasIn entrada) {
        return servicio.reordenarPreguntas(id(actor), cursoId, entrada);
    }

    /**
     * Valida y marca como finalizada la configuración del examen sin publicar el curso.
     *
     * @param actor docente autenticado propietario del curso.
     * @param cursoId identificador del curso.
     * @param entrada configuración final validada del examen.
     * @return examen final listo para su publicación junto con el curso.
     */
    @Operation(summary = "Validar y finalizar configuración del examen final",
            description = "Comprueba preguntas y parámetros mínimos sin publicar automáticamente el curso.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Configuración del examen finalizada"),
            @ApiResponse(responseCode = "400", description = "Configuración inválida"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad DOCENTE, curso ajeno o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Curso no encontrado"),
            @ApiResponse(responseCode = "409", description = "Faltan preguntas válidas o conflicto de versión")
    })
    @PostMapping("/finalizar")
    public ExamenCursoOut finalizar(
            Principal actor,
            @Parameter(description = "UUID del curso") @PathVariable UUID cursoId,
            @Valid @RequestBody ExamenConfigIn entrada) {
        return servicio.finalizar(id(actor), cursoId, entrada);
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }
}
