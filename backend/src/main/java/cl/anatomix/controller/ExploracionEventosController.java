package cl.anatomix.controller;

import cl.anatomix.dto.EventoExploracionIn;
import cl.anatomix.dto.EventoExploracionOut;
import cl.anatomix.service.EventoExploracionService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Registro protegido de eventos técnicos de exploración anatómica en MongoDB. */
@RestController
@RequestMapping("/api/exploracion/eventos")
public class ExploracionEventosController {
    private final EventoExploracionService servicio;

    public ExploracionEventosController(EventoExploracionService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Registrar evento técnico no sensible de exploración anatómica")
    @PostMapping
    public ResponseEntity<EventoExploracionOut> registrar(
            Principal actor,
            @Valid @RequestBody EventoExploracionIn entrada) {
        EventoExploracionOut salida = servicio.registrar(UUID.fromString(actor.getName()), entrada);
        HttpStatus status = salida.duplicado() ? HttpStatus.OK : HttpStatus.CREATED;
        return ResponseEntity.status(status)
                .cacheControl(CacheControl.noStore())
                .body(salida);
    }
}
