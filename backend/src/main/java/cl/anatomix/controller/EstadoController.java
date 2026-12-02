package cl.anatomix.controller;

import cl.anatomix.dto.EstadoOut;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Controlador REST de diagnóstico operativo del backend de ANATOMIX.
 *
 * <p>Expone el endpoint público {@code GET /api/estado} (y {@code HEAD} vía {@code SeguridadHttp})
 * para verificar que la aplicación recibe peticiones HTTP.
 */
@Tag(name = "Estado del sistema")
@RestController
public class EstadoController {

    /**
     * Informa la disponibilidad básica del servicio backend.
     *
     * @return estado operativo actual ({@code disponible}).
     */
    @Operation(summary = "Consultar disponibilidad básica del backend",
            description = "Endpoint público sin autenticación ni dependencias de negocio para comprobar que el proceso HTTP responde.")
    @ApiResponse(responseCode = "200", description = "Servicio HTTP disponible")
    @GetMapping("/api/estado")
    public EstadoOut consultarEstado() {
        return new EstadoOut("disponible");
    }
}
