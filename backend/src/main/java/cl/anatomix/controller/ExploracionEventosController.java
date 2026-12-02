package cl.anatomix.controller;

import cl.anatomix.dto.EventoExploracionIn;
import cl.anatomix.dto.EventoExploracionOut;
import cl.anatomix.service.EventoExploracionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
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

/**
 * Controlador REST del módulo de exploración anatómica para registrar telemetría técnica en MongoDB.
 *
 * <p>Expone {@code POST /api/exploracion/eventos} solo para usuarios autenticados, delegando
 * deduplicación, validación de referencia anatómica y almacenamiento documental no sensible en
 * {@link EventoExploracionService}.
 */
@Tag(name = "Exploración y eventos")
@RestController
@RequestMapping("/api/exploracion/eventos")
public class ExploracionEventosController {
    private final EventoExploracionService servicio;

    public ExploracionEventosController(EventoExploracionService servicio) {
        this.servicio = servicio;
    }

    /**
     * Registra un evento técnico no sensible de interacción en el explorador anatómico 3D.
     *
     * @param actor usuario autenticado que genera el evento.
     * @param entrada datos técnicos validados del evento de exploración.
     * @return respuesta HTTP 201 sin caché si se creó el evento, o HTTP 200 si fue reconocido como duplicado.
     */
    @Operation(summary = "Registrar evento técnico no sensible de exploración anatómica",
            description = "Persiste en MongoDB (evento_exploracion) aplicando lista blanca de tipos, meshKeys y metadatos, deduplicación por eventoId y tolerancia a indisponibilidad de MongoDB sin afectar PostgreSQL ni la sesión.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Evento técnico registrado por primera vez"),
            @ApiResponse(responseCode = "200", description = "Evento reconocido de forma idempotente (duplicado=true)"),
            @ApiResponse(responseCode = "400", description = "Tipo de evento, unidad, estructura o metadatos fuera de lista blanca"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Token CSRF inválido o sin permiso sobre el curso referenciado"),
            @ApiResponse(responseCode = "429", description = "Límite de frecuencia de eventos excedido para el usuario"),
            @ApiResponse(responseCode = "503", description = "MongoDB temporalmente no disponible (SERVICIO_DOCUMENTAL_NO_DISPONIBLE)")
    })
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
