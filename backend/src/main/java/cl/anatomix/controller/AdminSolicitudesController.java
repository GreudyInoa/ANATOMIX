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

/**
 * Controlador REST del módulo administrativo para revisar y resolver solicitudes de habilitación docente.
 *
 * <p>Atiende las rutas bajo {@code /api/admin/solicitudes-docente}, restringidas a usuarios con
 * autoridad {@code ADMIN}, delegando las reglas de revisión, entrega segura de comprobantes PNG
 * y asignación del rol docente en {@link SolicitudDocenteService}.
 */
@RestController
@RequestMapping("/api/admin/solicitudes-docente")
public class AdminSolicitudesController {
    private final SolicitudDocenteService servicio;

    public AdminSolicitudesController(SolicitudDocenteService servicio) {
        this.servicio = servicio;
    }

    /**
     * Obtiene el conteo resumido de solicitudes docentes agrupado por estado.
     *
     * @param principal usuario administrador autenticado.
     * @return totales de solicitudes pendientes, aprobadas, rechazadas y en corrección.
     */
    @Operation(summary = "Resumen de solicitudes docentes por estado")
    @GetMapping("/resumen")
    public AdminDtos.ResumenSolicitudesOut resumen(Principal principal) {
        return servicio.resumen(UUID.fromString(principal.getName()));
    }

    /**
     * Lista paginadamente las solicitudes docentes con filtros opcionales de estado y búsqueda.
     *
     * @param principal usuario administrador autenticado.
     * @param estado filtro opcional por {@link EstadoSolicitud}.
     * @param q término de búsqueda por solicitante, correo o institución.
     * @param page número de página basado en cero.
     * @param size tamaño de página solicitado.
     * @param sort criterio de ordenamiento {@code campo,direccion}.
     * @return página de solicitudes docentes coincidentes.
     */
    @Operation(summary = "Buscar solicitudes por solicitante, correo, institución y estado")
    @GetMapping
    public PageDto<SolicitudDocenteOut> listar(Principal principal, @RequestParam(required = false) EstadoSolicitud estado,
            @RequestParam(defaultValue = "") String q, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size, @RequestParam(defaultValue = "creadoEn,desc") String sort) {
        return servicio.listar(UUID.fromString(principal.getName()), estado, q, page, size, sort);
    }

    /**
     * Consulta el detalle de una solicitud docente específica.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador de la solicitud docente.
     * @return detalle de la solicitud.
     */
    @Operation(summary = "Consultar el detalle de una solicitud")
    @GetMapping("/{id}")
    public SolicitudDocenteOut detalle(Principal principal, @PathVariable UUID id) {
        return servicio.detalle(UUID.fromString(principal.getName()), id);
    }

    /**
     * Devuelve el comprobante PNG privado asociado a una solicitud docente sin almacenamiento en caché.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador de la solicitud docente.
     * @param inline indica si el archivo se entrega para vista en línea ({@code true}) o descarga adjunta ({@code false}).
     * @return respuesta HTTP 200 con contenido {@code image/png}, cabecera {@code Cache-Control: no-store} y disposición apropiada.
     */
    @Operation(summary = "Descargar o previsualizar el comprobante privado sin metadatos")
    @GetMapping(value = "/{id}/documento", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> documento(Principal principal, @PathVariable UUID id,
            @RequestParam(defaultValue = "false") boolean inline) {
        byte[] imagen = servicio.documento(UUID.fromString(principal.getName()), id);
        String disposicion = inline ? "inline; filename=\"comprobante.png\"" : "attachment; filename=\"comprobante.png\"";
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG).cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposicion).body(imagen);
    }

    /**
     * Aprueba una solicitud docente pendiente y habilita la capacidad docente en la cuenta solicitante.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador de la solicitud docente.
     * @param datos observación o motivo validado de la decisión.
     * @return solicitud actualizada en estado {@link EstadoSolicitud#APROBADA}.
     */
    @Operation(summary = "Aprobar y conceder capacidad docente al solicitante")
    @PostMapping("/{id}/aprobar")
    public SolicitudDocenteOut aprobar(Principal principal, @PathVariable UUID id, @Valid @RequestBody DecisionDocenteIn datos) {
        return servicio.decidir(UUID.fromString(principal.getName()), id, EstadoSolicitud.APROBADA, datos.motivo());
    }

    /**
     * Rechaza una solicitud docente pendiente registrando el motivo de la resolución.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador de la solicitud docente.
     * @param datos motivo validado del rechazo.
     * @return solicitud actualizada en estado {@link EstadoSolicitud#RECHAZADA}.
     */
    @Operation(summary = "Rechazar una solicitud pendiente con motivo")
    @PostMapping("/{id}/rechazar")
    public SolicitudDocenteOut rechazar(Principal principal, @PathVariable UUID id, @Valid @RequestBody DecisionDocenteIn datos) {
        return servicio.decidir(UUID.fromString(principal.getName()), id, EstadoSolicitud.RECHAZADA, datos.motivo());
    }

    /**
     * Cierra una solicitud docente pendiente solicitando correcciones al postulante.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador de la solicitud docente.
     * @param datos observaciones validadas para el solicitante.
     * @return solicitud actualizada en estado {@link EstadoSolicitud#CORRECCION_SOLICITADA}.
     */
    @Operation(summary = "Solicitar una corrección y cerrar el expediente con sus observaciones")
    @PostMapping("/{id}/correccion")
    public SolicitudDocenteOut correccion(Principal principal, @PathVariable UUID id, @Valid @RequestBody DecisionDocenteIn datos) {
        return servicio.decidir(UUID.fromString(principal.getName()), id, EstadoSolicitud.CORRECCION_SOLICITADA, datos.motivo());
    }
}
