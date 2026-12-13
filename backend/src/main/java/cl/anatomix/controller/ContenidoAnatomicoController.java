package cl.anatomix.controller;

import cl.anatomix.dto.ContenidoAnatomicoDtos;
import cl.anatomix.service.ContenidoAnatomicoService;
import cl.anatomix.service.impl.MedlinePlusService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ContenidoAnatomicoController {
    private final ContenidoAnatomicoService servicio;
    public ContenidoAnatomicoController(ContenidoAnatomicoService servicio) { this.servicio = servicio; }

    @Operation(summary = "Consultar contenido educativo anatómico del modelo",
            description = "Requiere sesión autenticada.",
            tags = {"Catálogo anatómico"})
    @GetMapping("/api/anatomia/modelos/{modeloId}/educacion")
    public ContenidoAnatomicoDtos.Modelo modelo(@PathVariable UUID modeloId) { return servicio.modelo(modeloId); }

    @Operation(summary = "Obtener contenido educativo de una estructura",
            description = "Requiere autoridad ADMIN.",
            tags = {"Administración"})
    @GetMapping("/api/admin/catalogo/estructuras/{estructuraId}/educacion")
    public ContenidoAnatomicoDtos.Detalle detalle(@PathVariable UUID estructuraId) { return servicio.detalle(estructuraId); }

    @Operation(summary = "Editar contenido educativo de una estructura",
            description = "Requiere autoridad ADMIN.",
            tags = {"Administración"})
    @PutMapping("/api/admin/catalogo/estructuras/{estructuraId}/educacion")
    public ContenidoAnatomicoDtos.Detalle editar(Principal actor, @PathVariable UUID estructuraId,
            @Valid @RequestBody ContenidoAnatomicoDtos.Edicion entrada) {
        return servicio.editar(UUID.fromString(actor.getName()), estructuraId, entrada);
    }

    @Operation(summary = "Buscar enfermedades en MedlinePlus para el catálogo anatómico",
            description = "Requiere autoridad ADMIN.",
            tags = {"Administración"})
    @GetMapping("/api/admin/catalogo/enfermedades/buscar")
    public MedlinePlusService.Busqueda buscarEnfermedades(Principal actor, @RequestParam String q) {
        return servicio.buscarEnfermedades(UUID.fromString(actor.getName()), q);
    }

    @Operation(summary = "Autocompletar sugerencias educativas de una estructura",
            description = "Requiere autoridad ADMIN.",
            tags = {"Administración"})
    @PostMapping("/api/admin/catalogo/estructuras/{estructuraId}/autocompletar")
    public ContenidoAnatomicoDtos.Sugerencia autocompletar(Principal actor, @PathVariable UUID estructuraId) {
        return servicio.autocompletar(UUID.fromString(actor.getName()), estructuraId);
    }
}
