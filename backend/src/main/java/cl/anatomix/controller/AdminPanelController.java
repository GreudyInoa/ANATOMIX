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

/**
 * Controlador REST del panel administrativo general de ANATOMIX.
 *
 * <p>Expone endpoints de consulta y restauración bajo {@code /api/admin} protegidos con la
 * autoridad {@code ADMIN}, delegando agregación de indicadores, gestión de papelera y consulta
 * consolidada de auditoría en {@link AdminPanelService}.
 */
@RestController
@RequestMapping("/api/admin")
@Validated
public class AdminPanelController {
    private final AdminPanelService servicio;

    public AdminPanelController(AdminPanelService servicio) {
        this.servicio = servicio;
    }

    /**
     * Obtiene los indicadores principales y la actividad reciente del panel administrativo.
     *
     * @param principal usuario administrador autenticado.
     * @return resumen con contadores operativos y últimos eventos de auditoría.
     */
    @Operation(summary = "Indicadores reales y actividad reciente del panel administrativo")
    @GetMapping("/resumen")
    public AdminDtos.ResumenPanelOut resumen(Principal principal) {
        return servicio.resumen(UUID.fromString(principal.getName()));
    }

    /**
     * Lista paginadamente los usuarios registrados con filtros opcionales.
     *
     * @param principal usuario administrador autenticado.
     * @param q término opcional de búsqueda por nombre o correo.
     * @param rol filtro opcional por rol asignado.
     * @param estado filtro opcional por estado de la cuenta.
     * @param page número de página basado en cero.
     * @param size cantidad de elementos por página (entre 1 y 50).
     * @param sort criterio de ordenamiento {@code campo,direccion}.
     * @return página de usuarios coincidentes.
     */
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

    /**
     * Consulta el detalle de un usuario y su historial de solicitudes docentes.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador del usuario consultado.
     * @return detalle del usuario con roles, estado e historial de solicitudes.
     */
    @Operation(summary = "Detalle de consulta de un usuario y su historial de solicitudes docentes")
    @GetMapping("/usuarios/{id}")
    public AdminDtos.UsuarioDetalleOut detalleUsuario(Principal principal, @PathVariable UUID id) {
        return servicio.detalleUsuario(UUID.fromString(principal.getName()), id);
    }

    /**
     * Consulta el catálogo anatómico completo con fines administrativos.
     *
     * @param principal usuario administrador autenticado.
     * @return estructura de unidades, modelos y estructuras anatómicas registradas.
     */
    @Operation(summary = "Consulta del catálogo anatómico real")
    @GetMapping("/catalogo")
    public AdminDtos.CatalogoAdminOut catalogo(Principal principal) {
        return servicio.catalogo(UUID.fromString(principal.getName()));
    }

    /**
     * Lista paginadamente los recursos educativos administrativos en papelera lógica.
     *
     * @param principal usuario administrador autenticado.
     * @param tipo filtro opcional por tipo de recurso en papelera.
     * @param q texto opcional de búsqueda.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio de ordenamiento {@code campo,direccion}.
     * @return página de elementos eliminados lógicamente.
     */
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

    /**
     * Restaura un recurso educativo desde la papelera administrativa hacia estado borrador.
     *
     * @param principal usuario administrador autenticado.
     * @param tipo tipo de recurso a restaurar.
     * @param id identificador del recurso en papelera.
     * @return resultado de la restauración con estado actualizado.
     */
    @Operation(summary = "Restaurar un recurso administrativo de la papelera a borrador")
    @PostMapping("/papelera/{tipo}/{id}/restaurar")
    public AdminDtos.RestauradoOut restaurar(Principal principal, @PathVariable String tipo, @PathVariable UUID id) {
        return servicio.restaurarPapelera(UUID.fromString(principal.getName()), tipo, id);
    }

    /**
     * Consulta el historial consolidado de auditoría administrativa en modo solo lectura.
     *
     * @param principal usuario administrador autenticado.
     * @param q texto opcional de búsqueda sobre el registro.
     * @param accion filtro opcional por acción registrada.
     * @param recursoTipo filtro opcional por tipo de recurso auditado.
     * @param actorId filtro opcional por identificador del actor.
     * @param desde límite temporal inferior inclusivo en formato ISO-8601.
     * @param hasta límite temporal superior inclusivo en formato ISO-8601.
     * @param page número de página basado en cero.
     * @param size cantidad de registros por página (entre 1 y 50).
     * @param sort criterio de ordenamiento {@code campo,direccion}.
     * @return página de eventos de auditoría coincidentes.
     */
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
