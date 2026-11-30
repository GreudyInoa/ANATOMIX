package cl.anatomix.controller;

import java.security.Principal;
import java.util.UUID;
import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.DecisionDocenteIn;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.SolicitudDocenteOut;
import cl.anatomix.entity.EstadoSolicitud;
import cl.anatomix.service.SolicitudDocenteService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/solicitudes-docente")
public class AdminSolicitudesController {
    private final SolicitudDocenteService servicio;

    public AdminSolicitudesController(SolicitudDocenteService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Resumen de solicitudes docentes por estado")
    @GetMapping("/resumen")
    public AdminDtos.ResumenSolicitudesOut resumen(Principal principal) {
        return servicio.resumen(UUID.fromString(principal.getName()));
    }

    @Operation(summary = "Buscar solicitudes por solicitante, correo, institución y estado")
    @GetMapping
    public PageDto<SolicitudDocenteOut> listar(Principal principal, @RequestParam(required = false) EstadoSolicitud estado,
            @RequestParam(defaultValue = "") String q, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size, @RequestParam(defaultValue = "creadoEn,desc") String sort) {
        return servicio.listar(UUID.fromString(principal.getName()), estado, q, page, size, sort);
    }

    @Operation(summary = "Consultar el detalle de una solicitud")
    @GetMapping("/{id}")
    public SolicitudDocenteOut detalle(Principal principal, @PathVariable UUID id) {
        return servicio.detalle(UUID.fromString(principal.getName()), id);
    }

    @Operation(summary = "Descargar o previsualizar el comprobante privado sin metadatos")
    @GetMapping(value = "/{id}/documento", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> documento(Principal principal, @PathVariable UUID id,
            @RequestParam(defaultValue = "false") boolean inline) {
        byte[] imagen = servicio.documento(UUID.fromString(principal.getName()), id);
        String disposicion = inline ? "inline; filename=\"comprobante.png\"" : "attachment; filename=\"comprobante.png\"";
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposicion).body(imagen);
    }

    @Operation(summary = "Aprobar y conceder capacidad docente al solicitante")
    @PostMapping("/{id}/aprobar")
    public SolicitudDocenteOut aprobar(Principal principal, @PathVariable UUID id, @Valid @RequestBody DecisionDocenteIn datos) {
        return servicio.decidir(UUID.fromString(principal.getName()), id, EstadoSolicitud.APROBADA, datos.motivo());
    }

    @Operation(summary = "Rechazar una solicitud pendiente con motivo")
    @PostMapping("/{id}/rechazar")
    public SolicitudDocenteOut rechazar(Principal principal, @PathVariable UUID id, @Valid @RequestBody DecisionDocenteIn datos) {
        return servicio.decidir(UUID.fromString(principal.getName()), id, EstadoSolicitud.RECHAZADA, datos.motivo());
    }

    @Operation(summary = "Solicitar una corrección y cerrar el expediente con sus observaciones")
    @PostMapping("/{id}/correccion")
    public SolicitudDocenteOut correccion(Principal principal, @PathVariable UUID id, @Valid @RequestBody DecisionDocenteIn datos) {
        return servicio.decidir(UUID.fromString(principal.getName()), id, EstadoSolicitud.CORRECCION_SOLICITADA, datos.motivo());
    }
}
