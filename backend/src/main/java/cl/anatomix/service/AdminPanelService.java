package cl.anatomix.service;

import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import java.time.Instant;
import java.util.UUID;

/**
 * Contrato de servicio del panel administrativo general de ANATOMIX.
 *
 * <p>Consolida indicadores operativos, consulta paginada de usuarios, inspección del catálogo
 * anatómico, gestión y restauración de la papelera administrativa (actividades y videos
 * generales) y consulta en solo lectura del historial consolidado de auditoría. Todas las
 * operaciones exigen autoridad {@code ADMIN} vigente.
 */
public interface AdminPanelService {

    /**
     * Calcula los indicadores operativos principales y recupera los 6 eventos más recientes de auditoría consolidada.
     *
     * @throws org.springframework.web.server.ResponseStatusException 401/403 si no posee rol {@code ADMIN} vigente.
     */
    AdminDtos.ResumenPanelOut resumen(UUID actor);

    /**
     * Lista paginadamente los usuarios registrados con filtros opcionales de texto, rol y estado.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si los filtros, paginación u orden son inválidos; 401/403 sin rol {@code ADMIN} vigente.
     */
    PageDto<AdminDtos.UsuarioItemOut> listarUsuarios(UUID actor, String q, String rol, String estado, int page, int size, String sort);

    /**
     * Consulta el detalle de una cuenta registrada, su perfil docente si aplica y su historial de solicitudes.
     *
     * @throws org.springframework.web.server.ResponseStatusException 401/403 sin rol {@code ADMIN} vigente; 404 si el usuario no existe.
     */
    AdminDtos.UsuarioDetalleOut detalleUsuario(UUID actor, UUID usuarioId);

    /**
     * Obtiene la jerarquía completa del catálogo anatómico (unidades, modelos y estructuras) junto
     * con el conteo de actividades y videos generales publicados por unidad.
     *
     * @throws org.springframework.web.server.ResponseStatusException 401/403 sin rol {@code ADMIN} vigente.
     */
    AdminDtos.CatalogoAdminOut catalogo(UUID actor);

    /**
     * Lista paginadamente en base de datos los recursos administrativos eliminados lógicamente.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si el tipo, paginación u orden son inválidos; 401/403 sin rol {@code ADMIN} vigente.
     */
    PageDto<AdminDtos.PapeleraItemOut> listarPapelera(UUID actor, String tipo, String q, int page, int size, String sort);

    /**
     * Restaura un recurso administrativo desde la papelera a estado {@code BORRADOR} y audita la recuperación.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si el tipo no es admitido; 403 si corresponde a un recurso privado docente/curso; 404 si no existe; 409 si no está en papelera o existe otro recurso activo con el mismo título.
     */
    AdminDtos.RestauradoOut restaurarPapelera(UUID actor, String tipo, UUID recursoId);

    void eliminarPapeleraDefinitivamente(UUID actor, String tipo, UUID recursoId, long version);

    /**
     * Consulta paginadamente en solo lectura el historial consolidado de auditoría administrativa.
     *
     * @throws org.springframework.web.server.ResponseStatusException 400 si paginación, texto u orden son inválidos; 401/403 sin rol {@code ADMIN} vigente.
     */
    PageDto<AdminDtos.AuditoriaItemOut> listarAuditoria(UUID actor, String q, String accion, String recursoTipo,
            UUID actorFiltro, Instant desde, Instant hasta, int page, int size, String sort);
}
