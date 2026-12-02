package cl.anatomix.controller;

import cl.anatomix.dto.CatalogoAnatomiaOut;
import cl.anatomix.service.CatalogoAnatomiaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.security.Principal;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Controlador REST del módulo docente para consultar el catálogo anatómico habilitado en cursos.
 *
 * <p>Atiende {@code /api/docente/catalogo-anatomia}, restringido a usuarios con autoridad
 * {@code DOCENTE}, y delega la carga optimizada de unidades, modelos y estructuras en
 * {@link CatalogoAnatomiaService}.
 */
@Tag(name = "Catálogo anatómico")
@RestController
@RequestMapping("/api/docente/catalogo-anatomia")
public class CatalogoAnatomiaController {
    private final CatalogoAnatomiaService servicio;

    public CatalogoAnatomiaController(CatalogoAnatomiaService servicio) { this.servicio = servicio; }

    /**
     * Obtiene las unidades, modelos y estructuras anatómicas habilitados para configurar cursos.
     *
     * @param actor docente autenticado.
     * @return catálogo anatómico jerárquico vigente.
     */
    @Operation(summary = "Consultar unidades, modelos y estructuras habilitados para cursos",
            description = "Requiere autoridad DOCENTE. Devuelve jerarquía optimizada sin exponer rutas físicas de archivos.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Catálogo anatómico jerárquico vigente"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad DOCENTE")
    })
    @GetMapping
    public CatalogoAnatomiaOut catalogo(Principal actor) {
        return servicio.catalogo(UUID.fromString(actor.getName()));
    }
}
