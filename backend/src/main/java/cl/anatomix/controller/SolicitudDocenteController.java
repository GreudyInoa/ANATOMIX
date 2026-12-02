package cl.anatomix.controller;

import java.net.URI;
import java.security.Principal;
import java.util.UUID;
import cl.anatomix.dto.SolicitudDocenteIn;
import cl.anatomix.dto.SolicitudDocenteOut;
import cl.anatomix.service.SolicitudDocenteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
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
@Tag(name = "Solicitudes docentes")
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
    @Operation(summary = "Presentar solicitud de habilitación docente con comprobante PNG",
            description = "Solicitud multipart/form-data (parte JSON 'datos' + parte PNG 'archivo' hasta 2 MiB y 4 MP). No concede rol DOCENTE automáticamente; exige aprobación administrativa.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Solicitud creada en estado PENDIENTE con cabecera Location"),
            @ApiResponse(responseCode = "400", description = "Metadatos o estructura multipart inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Token CSRF ausente o inválido"),
            @ApiResponse(responseCode = "409", description = "Ya posee rol DOCENTE o tiene una solicitud pendiente abierta"),
            @ApiResponse(responseCode = "413", description = "El comprobante PNG supera 2 MiB o 4 millones de píxeles"),
            @ApiResponse(responseCode = "415", description = "El archivo adjunto no es una imagen PNG válida")
    })
    @PostMapping(path = "/api/solicitudes-docente", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<SolicitudDocenteOut> presentar(Principal principal,
            @Parameter(description = "Metadatos JSON de la solicitud docente") @Valid @RequestPart("datos") SolicitudDocenteIn datos,
            @Parameter(description = "Comprobante privado en formato PNG (máx. 2 MiB)") @RequestPart("archivo") MultipartFile archivo) {
        var resultado = servicio.presentar(UUID.fromString(principal.getName()), datos, archivo);
        return ResponseEntity.created(URI.create("/api/me/solicitud-docente")).body(resultado);
    }

    /**
     * Consulta la última solicitud docente presentada por la cuenta autenticada.
     *
     * @param principal usuario autenticado titular del expediente.
     * @return resumen del expediente más reciente.
     */
    @Operation(summary = "Consultar último expediente docente propio",
            description = "Devuelve el estado del expediente más reciente de la cuenta en sesión sin exponer el binario ni rutas privadas.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Último expediente docente del solicitante"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "404", description = "La cuenta aún no registra solicitudes docentes")
    })
    @GetMapping("/api/me/solicitud-docente")
    public SolicitudDocenteOut ultima(Principal principal) {
        return servicio.ultimaPropia(UUID.fromString(principal.getName()));
    }
}
