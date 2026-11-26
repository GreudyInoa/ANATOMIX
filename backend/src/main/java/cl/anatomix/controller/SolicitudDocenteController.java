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

/** La sesión identifica al titular tanto al presentar como al consultar su último expediente. */
@RestController
public class SolicitudDocenteController {
    private final SolicitudDocenteService servicio;

    public SolicitudDocenteController(SolicitudDocenteService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Presentar la solicitud docente con un comprobante PNG privado")
    @PostMapping(path = "/api/solicitudes-docente", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<SolicitudDocenteOut> presentar(Principal principal,
            @Valid @RequestPart("datos") SolicitudDocenteIn datos, @RequestPart("archivo") MultipartFile archivo) {
        var resultado = servicio.presentar(UUID.fromString(principal.getName()), datos, archivo);
        return ResponseEntity.created(URI.create("/api/me/solicitud-docente")).body(resultado);
    }

    @Operation(summary = "Consultar el último expediente de la cuenta autenticada")
    @GetMapping("/api/me/solicitud-docente")
    public SolicitudDocenteOut ultima(Principal principal) {
        return servicio.ultimaPropia(UUID.fromString(principal.getName()));
    }
}
