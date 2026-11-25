package cl.anatomix.controller;

import cl.anatomix.dto.EstadoOut;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Permite comprobar por HTTP que el proceso local acepta peticiones. */
@RestController
public class EstadoController {

    @GetMapping("/api/estado")
    public EstadoOut consultarEstado() {
        return new EstadoOut("disponible");
    }
}
