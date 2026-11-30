package cl.anatomix.controller;

import cl.anatomix.dto.CatalogoAnatomiaOut;
import cl.anatomix.service.CatalogoAnatomiaService;
import io.swagger.v3.oas.annotations.Operation;
import java.security.Principal;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Catálogo anatómico para configurar cursos (solo docentes vigentes). */
@RestController
@RequestMapping("/api/docente/catalogo-anatomia")
public class CatalogoAnatomiaController {
    private final CatalogoAnatomiaService servicio;

    public CatalogoAnatomiaController(CatalogoAnatomiaService servicio) { this.servicio = servicio; }

    @Operation(summary = "Unidades, modelos y estructuras habilitados para cursos")
    @GetMapping
    public CatalogoAnatomiaOut catalogo(Principal actor) {
        return servicio.catalogo(UUID.fromString(actor.getName()));
    }
}
