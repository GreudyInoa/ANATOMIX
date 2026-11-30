package cl.anatomix.controller;

import cl.anatomix.dto.FichaAsignadaDtos.FichaEstudianteDetalleOut;
import cl.anatomix.dto.FichaAsignadaDtos.FichaEstudianteResumenOut;
import cl.anatomix.service.FichaAsignadaService;
import io.swagger.v3.oas.annotations.Operation;
import java.security.Principal;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Consulta estudiantil de solo lectura para fichas educativas publicadas dirigidas al estudiante autenticado. */
@RestController
@RequestMapping("/api/me/cursos/{cursoId}/fichas")
public class FichaAsignadaEstudianteController {
    private final FichaAsignadaService servicio;

    public FichaAsignadaEstudianteController(FichaAsignadaService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Listar fichas educativas publicadas asignadas al estudiante autenticado en el curso")
    @GetMapping
    public ResponseEntity<List<FichaEstudianteResumenOut>> listar(
            Principal actor,
            @PathVariable UUID cursoId) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.listarPublicadasEstudiante(UUID.fromString(actor.getName()), cursoId));
    }

    @Operation(summary = "Consultar el contenido completo de una ficha publicada propia en el curso")
    @GetMapping("/{fichaId}")
    public ResponseEntity<FichaEstudianteDetalleOut> detalle(
            Principal actor,
            @PathVariable UUID cursoId,
            @PathVariable UUID fichaId) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(servicio.detallePublicadaEstudiante(UUID.fromString(actor.getName()), cursoId, fichaId));
    }
}
