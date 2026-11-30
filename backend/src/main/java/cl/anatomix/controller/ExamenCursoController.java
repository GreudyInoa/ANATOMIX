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

/** Gestión docente del examen final y sus preguntas dentro de un curso privado. */
@RestController
@Validated
@RequestMapping("/api/docente/cursos/{cursoId}/examen")
public class ExamenCursoController {
    private final ExamenCursoService servicio;

    public ExamenCursoController(ExamenCursoService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Consultar la configuración y preguntas del examen final del curso")
    @GetMapping
    public ExamenCursoOut obtener(Principal actor, @PathVariable UUID cursoId) {
        return servicio.obtener(id(actor), cursoId);
    }

    @Operation(summary = "Crear o actualizar la configuración del examen final del curso")
    @PutMapping
    public ExamenCursoOut guardarConfiguracion(
            Principal actor,
            @PathVariable UUID cursoId,
            @Valid @RequestBody ExamenConfigIn entrada) {
        return servicio.guardarConfiguracion(id(actor), cursoId, entrada);
    }

    @Operation(summary = "Agregar una pregunta del motor común al examen final")
    @PostMapping("/preguntas")
    public ResponseEntity<ExamenCursoOut> agregarPregunta(
            Principal actor,
            @PathVariable UUID cursoId,
            @Valid @RequestBody PreguntaMotorIn entrada) {
        ExamenCursoOut salida = servicio.agregarPregunta(id(actor), cursoId, entrada);
        return ResponseEntity.created(URI.create("/api/docente/cursos/" + cursoId + "/examen")).body(salida);
    }

    @Operation(summary = "Editar una pregunta del examen final con control de versión")
    @PutMapping("/preguntas/{preguntaId}")
    public ExamenCursoOut editarPregunta(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID preguntaId,
            @Valid @RequestBody PreguntaExamenUpdateIn entrada) {
        return servicio.editarPregunta(id(actor), cursoId, preguntaId, entrada);
    }

    @Operation(summary = "Eliminar una pregunta del examen final y normalizar el orden")
    @DeleteMapping("/preguntas/{preguntaId}")
    public ExamenCursoOut eliminarPregunta(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID preguntaId,
            @RequestParam long version) {
        return servicio.eliminarPregunta(id(actor), cursoId, preguntaId, version);
    }

    @Operation(summary = "Persistir el reordenamiento completo de preguntas del examen final")
    @PutMapping("/preguntas/orden")
    public ExamenCursoOut reordenarPreguntas(
            Principal actor,
            @PathVariable UUID cursoId,
            @Valid @RequestBody ReordenarExamenPreguntasIn entrada) {
        return servicio.reordenarPreguntas(id(actor), cursoId, entrada);
    }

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
