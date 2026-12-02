package cl.anatomix.controller;

import cl.anatomix.dto.ExamenConfigIn;
import cl.anatomix.dto.ExamenCursoOut;
import cl.anatomix.dto.PreguntaExamenUpdateIn;
import cl.anatomix.dto.PreguntaMotorIn;
import cl.anatomix.dto.ReordenarExamenPreguntasIn;
import cl.anatomix.service.ExamenCursoService;
import io.swagger.v3.oas.annotations.Operation;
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
    @Operation(summary = "Consultar la configuración y preguntas del examen final del curso")
    @GetMapping
    public ExamenCursoOut obtener(Principal actor, @PathVariable UUID cursoId) {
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
    @Operation(summary = "Crear o actualizar la configuración del examen final del curso")
    @PutMapping
    public ExamenCursoOut guardarConfiguracion(
            Principal actor,
            @PathVariable UUID cursoId,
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
    @PostMapping("/preguntas")
    public ResponseEntity<ExamenCursoOut> agregarPregunta(
            Principal actor,
            @PathVariable UUID cursoId,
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
    @PutMapping("/preguntas/{preguntaId}")
    public ExamenCursoOut editarPregunta(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID preguntaId,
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
    @DeleteMapping("/preguntas/{preguntaId}")
    public ExamenCursoOut eliminarPregunta(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID preguntaId,
            @RequestParam long version) {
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
    @Operation(summary = "Persistir el reordenamiento completo de preguntas del examen final")
    @PutMapping("/preguntas/orden")
    public ExamenCursoOut reordenarPreguntas(
            Principal actor,
            @PathVariable UUID cursoId,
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
    @Operation(summary = "Validar y finalizar la configuración del examen sin publicar el curso")
    @PostMapping("/finalizar")
    public ExamenCursoOut finalizar(
            Principal actor,
            @PathVariable UUID cursoId,
            @Valid @RequestBody ExamenConfigIn entrada) {
        return servicio.finalizar(id(actor), cursoId, entrada);
    }

    private UUID id(Principal actor) {
        return UUID.fromString(actor.getName());
    }
}
