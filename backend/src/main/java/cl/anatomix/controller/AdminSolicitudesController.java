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
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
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

/** Controlador REST administrativo para la revisión y resolución de solicitudes docentes. */
@Tag(name = "Administración")
@RestController
@RequestMapping("/api/admin/solicitudes-docente")
public class AdminSolicitudesController {
    private final SolicitudDocenteService servicio;

    public AdminSolicitudesController(SolicitudDocenteService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Resumen de solicitudes docentes por estado",
            description = "Requiere autoridad ADMIN.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Totales agrupados por estado de solicitud"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad ADMIN")
    })
    @GetMapping("/resumen")
    public AdminDtos.ResumenSolicitudesOut resumen(Principal principal) {
        return servicio.resumen(UUID.fromString(principal.getName()));
    }

    @Operation(summary = "Listar y buscar solicitudes docentes",
            description = "Requiere autoridad ADMIN. No incluye contenido binario del comprobante.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de solicitudes docentes"),
            @ApiResponse(responseCode = "400", description = "Parámetros de filtro, paginación o sort inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad ADMIN")
    })
    @GetMapping
    public PageDto<SolicitudDocenteOut> listar(Principal principal,
            @Parameter(description = "Filtro por estado (PENDIENTE, APROBADA, RECHAZADA, CORRECCION_SOLICITADA)") @RequestParam(required = false) EstadoSolicitud estado,
            @Parameter(description = "Búsqueda por solicitante, correo o institución") @RequestParam(defaultValue = "") String q,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "20") int size,
            @Parameter(description = "Criterio campo,direccion") @RequestParam(defaultValue = "creadoEn,desc") String sort) {
        return servicio.listar(UUID.fromString(principal.getName()), estado, q, page, size, sort);
    }

    @Operation(summary = "Consultar detalle de una solicitud docente")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Detalle del expediente docente"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad ADMIN"),
            @ApiResponse(responseCode = "404", description = "Solicitud no encontrada")
    })
    @GetMapping("/{id}")
    public SolicitudDocenteOut detalle(Principal principal,
            @Parameter(description = "UUID de la solicitud docente") @PathVariable UUID id) {
        return servicio.detalle(UUID.fromString(principal.getName()), id);
    }

    @Operation(summary = "Descargar o previsualizar comprobante PNG privado",
            description = "Requiere autoridad ADMIN. Devuelve imagen PNG recodificada sin metadatos EXIF y con Cache-Control: no-store.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Comprobante binario en formato image/png",
                    content = @Content(mediaType = MediaType.IMAGE_PNG_VALUE,
                            schema = @Schema(type = "string", format = "binary"))),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad ADMIN"),
            @ApiResponse(responseCode = "404", description = "Solicitud o comprobante no encontrado")
    })
    @GetMapping(value = "/{id}/documento", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> documento(Principal principal,
            @Parameter(description = "UUID de la solicitud docente") @PathVariable UUID id,
            @Parameter(description = "true para vista inline; false para descarga attachment") @RequestParam(defaultValue = "false") boolean inline) {
        byte[] imagen = servicio.documento(UUID.fromString(principal.getName()), id);
        String disposicion = inline ? "inline; filename=\"comprobante.png\"" : "attachment; filename=\"comprobante.png\"";
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposicion).body(imagen);
    }

    @Operation(summary = "Aprobar solicitud y conceder capacidad DOCENTE",
            description = "Requiere autoridad ADMIN y CSRF. Conserva el UUID del usuario, agrega rol DOCENTE y registra auditoría en una transacción.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Solicitud aprobada y capacidad docente otorgada"),
            @ApiResponse(responseCode = "400", description = "Motivo de decisión inválido"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad ADMIN o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Solicitud no encontrada"),
            @ApiResponse(responseCode = "409", description = "Solicitud ya resuelta o cuenta incompatible")
    })
    @PostMapping("/{id}/aprobar")
    public SolicitudDocenteOut aprobar(Principal principal,
            @Parameter(description = "UUID de la solicitud docente") @PathVariable UUID id,
            @Valid @RequestBody DecisionDocenteIn datos) {
        return servicio.decidir(UUID.fromString(principal.getName()), id, EstadoSolicitud.APROBADA, datos.motivo());
    }

    @Operation(summary = "Rechazar una solicitud docente pendiente con motivo")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Solicitud rechazada y auditada"),
            @ApiResponse(responseCode = "400", description = "Motivo obligatorio inválido"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad ADMIN o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Solicitud no encontrada"),
            @ApiResponse(responseCode = "409", description = "La solicitud ya fue resuelta")
    })
    @PostMapping("/{id}/rechazar")
    public SolicitudDocenteOut rechazar(Principal principal,
            @Parameter(description = "UUID de la solicitud docente") @PathVariable UUID id,
            @Valid @RequestBody DecisionDocenteIn datos) {
        return servicio.decidir(UUID.fromString(principal.getName()), id, EstadoSolicitud.RECHAZADA, datos.motivo());
    }

    @Operation(summary = "Solicitar correcciones y cerrar expediente con observaciones")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Corrección solicitada y auditada"),
            @ApiResponse(responseCode = "400", description = "Observaciones obligatorias inválidas"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad ADMIN o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Solicitud no encontrada"),
            @ApiResponse(responseCode = "409", description = "La solicitud ya fue resuelta")
    })
    @PostMapping("/{id}/correccion")
    public SolicitudDocenteOut correccion(Principal principal,
            @Parameter(description = "UUID de la solicitud docente") @PathVariable UUID id,
            @Valid @RequestBody DecisionDocenteIn datos) {
        return servicio.decidir(UUID.fromString(principal.getName()), id, EstadoSolicitud.CORRECCION_SOLICITADA, datos.motivo());
    }
}
