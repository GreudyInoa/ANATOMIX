package cl.anatomix.controller;

import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import cl.anatomix.service.AdminPanelService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.security.Principal;
import java.time.Instant;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
@Validated
public class AdminPanelController {
    private final AdminPanelService servicio;

    public AdminPanelController(AdminPanelService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Indicadores reales y actividad reciente del panel administrativo")
    @GetMapping("/resumen")
    public AdminDtos.ResumenPanelOut resumen(Principal principal) {
        return servicio.resumen(UUID.fromString(principal.getName()));
    }

    @Operation(summary = "Consulta paginada de usuarios registrados")
    @GetMapping("/usuarios")
    public PageDto<AdminDtos.UsuarioItemOut> usuarios(
            Principal principal,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String rol,
            @RequestParam(required = false) String estado,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "12") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "creadoEn,desc") String sort) {
        return servicio.listarUsuarios(UUID.fromString(principal.getName()), q, rol, estado, page, size, sort);
    }

    @Operation(summary = "Detalle de consulta de un usuario y su historial de solicitudes docentes")
    @GetMapping("/usuarios/{id}")
    public AdminDtos.UsuarioDetalleOut detalleUsuario(Principal principal, @PathVariable UUID id) {
        return servicio.detalleUsuario(UUID.fromString(principal.getName()), id);
    }

    @Operation(summary = "Consulta del catálogo anatómico real")
    @GetMapping("/catalogo")
    public AdminDtos.CatalogoAdminOut catalogo(Principal principal) {
        return servicio.catalogo(UUID.fromString(principal.getName()));
    }

    @Operation(summary = "Listado paginado de recursos administrativos en papelera")
    @GetMapping("/papelera")
    public PageDto<AdminDtos.PapeleraItemOut> papelera(
            Principal principal,
            @RequestParam(required = false) String tipo,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "12") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "eliminadoEn,desc") String sort) {
        return servicio.listarPapelera(UUID.fromString(principal.getName()), tipo, q, page, size, sort);
    }

    @Operation(summary = "Restaurar un recurso administrativo de la papelera a borrador")
    @PostMapping("/papelera/{tipo}/{id}/restaurar")
    public AdminDtos.RestauradoOut restaurar(Principal principal, @PathVariable String tipo, @PathVariable UUID id) {
        return servicio.restaurarPapelera(UUID.fromString(principal.getName()), tipo, id);
    }

    @Operation(summary = "Consultar historial de auditoría administrativa en solo lectura")
    @GetMapping("/auditoria")
    public PageDto<AdminDtos.AuditoriaItemOut> auditoria(
            Principal principal,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String accion,
            @RequestParam(required = false) String recursoTipo,
            @RequestParam(required = false) UUID actorId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant hasta,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "15") @Min(1) @Max(50) int size,
            @RequestParam(defaultValue = "ocurridoEn,desc") String sort) {
        return servicio.listarAuditoria(
                UUID.fromString(principal.getName()), q, accion, recursoTipo, actorId, desde, hasta, page, size, sort);
    }
}
