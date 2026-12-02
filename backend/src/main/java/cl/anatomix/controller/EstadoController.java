package cl.anatomix.controller;

import cl.anatomix.dto.EstadoOut;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Controlador REST de diagnóstico operativo del backend de ANATOMIX.
 *
 * <p>Expone el endpoint público {@code GET /api/estado} (y {@code HEAD} vía {@code SeguridadHttp})
 * para verificar que la aplicación recibe peticiones HTTP.
 */
@RestController
public class EstadoController {

    /**
     * Informa la disponibilidad básica del servicio backend.
     *
     * @return estado operativo actual ({@code disponible}).
     */
    @GetMapping("/api/estado")
    public EstadoOut consultarEstado() {
        return new EstadoOut("disponible");
    }
}
