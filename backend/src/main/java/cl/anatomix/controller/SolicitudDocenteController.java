package cl.anatomix.controller;

import java.net.URI;
import java.security.Principal;
import java.util.UUID;
import cl.anatomix.dto.SolicitudDocenteIn;
import cl.anatomix.dto.SolicitudDocenteOut;
import cl.anatomix.service.SolicitudDocenteService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * Controlador REST del módulo de habilitación docente para que una cuenta autenticada presente
 * su postulación y consulte el estado de su último expediente.
 *
 * <p>El titular se resuelve exclusivamente desde la sesión autenticada sin aceptar identificadores
 * de usuario por parámetro. La validación del comprobante PNG y las reglas de reenvío se delegan
 * en {@link SolicitudDocenteService}.
 */
@RestController
public class SolicitudDocenteController {
    private final SolicitudDocenteService servicio;

    public SolicitudDocenteController(SolicitudDocenteService servicio) {
        this.servicio = servicio;
    }

    /**
     * Presenta una nueva solicitud de habilitación docente adjuntando un comprobante PNG privado.
     *
     * @param principal usuario autenticado solicitante.
     * @param datos metadatos validados de la solicitud docente.
     * @param archivo comprobante en formato PNG para verificación administrativa.
     * @return respuesta HTTP 201 con cabecera {@code Location} apuntando al expediente propio y la solicitud creada.
     */
    @Operation(summary = "Presentar la solicitud docente con un comprobante PNG privado")
    @PostMapping(path = "/api/solicitudes-docente", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<SolicitudDocenteOut> presentar(Principal principal,
            @Valid @RequestPart("datos") SolicitudDocenteIn datos, @RequestPart("archivo") MultipartFile archivo) {
        var resultado = servicio.presentar(UUID.fromString(principal.getName()), datos, archivo);
        return ResponseEntity.created(URI.create("/api/me/solicitud-docente")).body(resultado);
    }

    /**
     * Consulta la última solicitud docente presentada por la cuenta autenticada.
     *
     * @param principal usuario autenticado titular del expediente.
     * @return resumen del expediente más reciente.
     */
    @Operation(summary = "Consultar el último expediente de la cuenta autenticada")
    @GetMapping("/api/me/solicitud-docente")
    public SolicitudDocenteOut ultima(Principal principal) {
        return servicio.ultimaPropia(UUID.fromString(principal.getName()));
    }
}
