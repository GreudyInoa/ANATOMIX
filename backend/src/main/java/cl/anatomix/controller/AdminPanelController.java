package cl.anatomix.controller;

import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import cl.anatomix.service.AdminPanelService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.Valid;
import java.security.Principal;
import java.time.Instant;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestBody;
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
@Tag(name = "Administración")
@RestController
@RequestMapping("/api/admin")
@Validated
public class AdminPanelController {
    public record VersionPapeleraIn(@NotNull Long version) {}
    private final AdminPanelService servicio;

    public AdminPanelController(AdminPanelService servicio) {
        this.servicio = servicio;
    }

    @Operation(summary = "Eliminar definitivamente un recurso administrativo de la papelera",
            description = "Requiere autoridad ADMIN y versión optimista vigente.")
    @PostMapping("/papelera/{tipo}/{id}/eliminar-definitivamente")
    public ResponseEntity<Void> eliminarPapeleraDefinitivamente(Principal principal, @PathVariable String tipo,
            @PathVariable UUID id, @Valid @RequestBody VersionPapeleraIn entrada) {
        servicio.eliminarPapeleraDefinitivamente(UUID.fromString(principal.getName()), tipo, id, entrada.version());
        return ResponseEntity.noContent().build();
    }

    /**
     * Obtiene los indicadores principales y la actividad reciente del panel administrativo.
     *
     * @param principal usuario administrador autenticado.
     * @return resumen con contadores operativos y últimos eventos de auditoría.
     */
    @Operation(summary = "Indicadores reales y actividad reciente del panel administrativo",
            description = "Requiere autoridad ADMIN.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Indicadores agregados y últimos eventos de auditoría"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad ADMIN")
    })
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
    @Operation(summary = "Consulta paginada de usuarios registrados",
            description = "Requiere autoridad ADMIN. Paginación real en PostgreSQL sin exponer hashes de contraseña.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de usuarios registrados"),
            @ApiResponse(responseCode = "400", description = "Filtros, paginación o sort inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad ADMIN")
    })
    @GetMapping("/usuarios")
    public PageDto<AdminDtos.UsuarioItemOut> usuarios(
            Principal principal,
            @Parameter(description = "Búsqueda por nombre o correo") @RequestParam(required = false) String q,
            @Parameter(description = "Filtro por rol (ESTUDIANTE, DOCENTE, ADMIN)") @RequestParam(required = false) String rol,
            @Parameter(description = "Filtro por estado (ACTIVO, BLOQUEADO)") @RequestParam(required = false) String estado,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "12") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: creadoEn, nombre o email con asc|desc") @RequestParam(defaultValue = "creadoEn,desc") String sort) {
        return servicio.listarUsuarios(UUID.fromString(principal.getName()), q, rol, estado, page, size, sort);
    }

    /**
     * Consulta el detalle de un usuario y su historial de solicitudes docentes.
     *
     * @param principal usuario administrador autenticado.
     * @param id identificador del usuario consultado.
     * @return detalle del usuario con roles, estado e historial de solicitudes.
     */
    @Operation(summary = "Detalle de consulta de un usuario y su historial docente",
            description = "Requiere autoridad ADMIN. No expone credenciales ni comprobantes binarios.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Detalle del usuario e historial de solicitudes"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad ADMIN"),
            @ApiResponse(responseCode = "404", description = "Usuario no encontrado")
    })
    @GetMapping("/usuarios/{id}")
    public AdminDtos.UsuarioDetalleOut detalleUsuario(Principal principal,
            @Parameter(description = "UUID del usuario") @PathVariable UUID id) {
        return servicio.detalleUsuario(UUID.fromString(principal.getName()), id);
    }

    /**
     * Consulta el catálogo anatómico completo con fines administrativos.
     *
     * @param principal usuario administrador autenticado.
     * @return estructura de unidades, modelos y estructuras anatómicas registradas.
     */
    @Operation(summary = "Consulta del catálogo anatómico real (administración)",
            description = "Requiere autoridad ADMIN. Precarga por lotes sin N+1 ni rutas físicas privadas.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Catálogo anatómico administrativo"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad ADMIN")
    })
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
    @Operation(summary = "Listado paginado de recursos administrativos en papelera",
            description = "Requiere autoridad ADMIN. Incluye solo recursos generales administrados (nunca recursos privados de docentes).")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de recursos administrativos en papelera"),
            @ApiResponse(responseCode = "400", description = "Tipo, paginación o sort inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad ADMIN")
    })
    @GetMapping("/papelera")
    public PageDto<AdminDtos.PapeleraItemOut> papelera(
            Principal principal,
            @Parameter(description = "Filtro por tipo (ACTIVIDAD_GENERAL, VIDEO_GENERAL)") @RequestParam(required = false) String tipo,
            @Parameter(description = "Búsqueda por título") @RequestParam(required = false) String q,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "12") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: eliminadoEn, titulo, actualizadoEn o creadoEn con asc|desc") @RequestParam(defaultValue = "eliminadoEn,desc") String sort) {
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
    @Operation(summary = "Restaurar un recurso administrativo de la papelera a borrador",
            description = "Requiere autoridad ADMIN y CSRF. Restaura estrictamente a BORRADOR validando colisiones de título.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Recurso restaurado en estado BORRADOR"),
            @ApiResponse(responseCode = "400", description = "Tipo de recurso inválido"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Sin autoridad ADMIN o CSRF inválido"),
            @ApiResponse(responseCode = "404", description = "Recurso no encontrado"),
            @ApiResponse(responseCode = "409", description = "Recurso no está en papelera o colisión de título activo")
    })
    @PostMapping("/papelera/{tipo}/{id}/restaurar")
    public AdminDtos.RestauradoOut restaurar(Principal principal,
            @Parameter(description = "Tipo de recurso (ACTIVIDAD_GENERAL o VIDEO_GENERAL)") @PathVariable String tipo,
            @Parameter(description = "UUID del recurso en papelera") @PathVariable UUID id) {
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
    @Operation(summary = "Consultar historial consolidado de auditoría en solo lectura",
            description = "Requiere autoridad ADMIN. Paginación real sobre la vista consolidada v_auditoria_consolidada sin secretos ni comprobantes.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Página de eventos consolidados de auditoría"),
            @ApiResponse(responseCode = "400", description = "Filtros temporales, paginación o sort inválidos"),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "403", description = "Se requiere autoridad ADMIN")
    })
    @GetMapping("/auditoria")
    public PageDto<AdminDtos.AuditoriaItemOut> auditoria(
            Principal principal,
            @Parameter(description = "Búsqueda textual en detalle o actor") @RequestParam(required = false) String q,
            @Parameter(description = "Filtro por código de acción") @RequestParam(required = false) String accion,
            @Parameter(description = "Filtro por tipo de recurso auditado") @RequestParam(required = false) String recursoTipo,
            @Parameter(description = "Filtro por UUID del actor") @RequestParam(required = false) UUID actorId,
            @Parameter(description = "Fecha/hora mínima inclusiva ISO-8601") @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant desde,
            @Parameter(description = "Fecha/hora máxima inclusiva ISO-8601") @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant hasta,
            @Parameter(description = "Página base 0") @RequestParam(defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Tamaño de página (1 a 50)") @RequestParam(defaultValue = "15") @Min(1) @Max(50) int size,
            @Parameter(description = "Orden permitido: ocurridoEn, accion o recursoTipo con asc|desc") @RequestParam(defaultValue = "ocurridoEn,desc") String sort) {
        return servicio.listarAuditoria(
                UUID.fromString(principal.getName()), q, accion, recursoTipo, actorId, desde, hasta, page, size, sort);
    }
}
