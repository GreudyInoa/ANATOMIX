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
     * @param actor identificador del administrador autenticado.
     * @return resumen con contadores de usuarios, solicitudes, recursos y actividad reciente.
     * @throws org.springframework.web.server.ResponseStatusException 401/403 si no posee rol {@code ADMIN} vigente.
     */
    AdminDtos.ResumenPanelOut resumen(UUID actor);

    /**
     * Lista paginadamente los usuarios registrados con filtros opcionales de texto, rol y estado.
     *
     * @param actor identificador del administrador autenticado.
     * @param q término opcional de búsqueda (hasta 160 caracteres).
     * @param rol filtro opcional ({@code ESTUDIANTE}, {@code DOCENTE} o {@code ADMIN}).
     * @param estado filtro opcional ({@code ACTIVO}, {@code BLOQUEADO} o {@code ELIMINADO}).
     * @param page número de página basado en cero.
     * @param size tamaño de página (entre 1 y 50).
     * @param sort criterio {@code campo,direccion} permitido ({@code creadoEn}, {@code nombre} o {@code emailNormalizado}).
     * @return página de usuarios enriquecidos con sus roles ordenados y última solicitud docente.
     * @throws org.springframework.web.server.ResponseStatusException 400 si los filtros, paginación u orden son inválidos; 401/403 sin rol {@code ADMIN} vigente.
     */
    PageDto<AdminDtos.UsuarioItemOut> listarUsuarios(UUID actor, String q, String rol, String estado, int page, int size, String sort);

    /**
     * Consulta el detalle de una cuenta registrada, su perfil docente si aplica y su historial de solicitudes.
     *
     * @param actor identificador del administrador autenticado.
     * @param usuarioId identificador del usuario consultado.
     * @return detalle del usuario e historial completo de postulaciones docentes.
     * @throws org.springframework.web.server.ResponseStatusException 401/403 sin rol {@code ADMIN} vigente; 404 si el usuario no existe.
     */
    AdminDtos.UsuarioDetalleOut detalleUsuario(UUID actor, UUID usuarioId);

    /**
     * Obtiene la jerarquía completa del catálogo anatómico (unidades, modelos y estructuras) junto
     * con el conteo de actividades y videos generales publicados por unidad.
     *
     * @param actor identificador del administrador autenticado.
     * @return catálogo anatómico estructurado para el panel administrativo.
     * @throws org.springframework.web.server.ResponseStatusException 401/403 sin rol {@code ADMIN} vigente.
     */
    AdminDtos.CatalogoAdminOut catalogo(UUID actor);

    /**
     * Lista paginadamente en base de datos los recursos administrativos eliminados lógicamente.
     *
     * @param actor identificador del administrador autenticado.
     * @param tipo filtro opcional ({@code ACTIVIDAD_GENERAL} o {@code VIDEO_GENERAL}).
     * @param q término opcional de búsqueda textual.
     * @param page número de página basado en cero.
     * @param size tamaño de página (entre 1 y 50).
     * @param sort criterio {@code campo,direccion} permitido ({@code eliminadoEn}, {@code titulo}, {@code actualizadoEn} o {@code creadoEn}).
     * @return página polimórfica de recursos en papelera con nombre de unidad y actor que eliminó.
     * @throws org.springframework.web.server.ResponseStatusException 400 si el tipo, paginación u orden son inválidos; 401/403 sin rol {@code ADMIN} vigente.
     */
    PageDto<AdminDtos.PapeleraItemOut> listarPapelera(UUID actor, String tipo, String q, int page, int size, String sort);

    /**
     * Restaura un recurso administrativo desde la papelera a estado {@code BORRADOR} y audita la recuperación.
     *
     * @param actor identificador del administrador autenticado.
     * @param tipo tipo de recurso ({@code ACTIVIDAD_GENERAL} o {@code VIDEO_GENERAL}).
     * @param recursoId identificador del recurso eliminado lógicamente.
     * @return identificador, tipo, nuevo estado y versión resultante.
     * @throws org.springframework.web.server.ResponseStatusException 400 si el tipo no es admitido; 403 si corresponde a un recurso privado docente/curso; 404 si no existe; 409 si no está en papelera o existe otro recurso activo con el mismo título.
     */
    AdminDtos.RestauradoOut restaurarPapelera(UUID actor, String tipo, UUID recursoId);

    void eliminarPapeleraDefinitivamente(UUID actor, String tipo, UUID recursoId, long version);

    /**
     * Consulta paginadamente en solo lectura el historial consolidado de auditoría administrativa.
     *
     * @param actor identificador del administrador autenticado.
     * @param q término opcional de búsqueda libre.
     * @param accion filtro opcional por código de acción.
     * @param recursoTipo filtro opcional por tipo de recurso auditado.
     * @param actorFiltro filtro opcional por identificador del actor registrado.
     * @param desde fecha/hora mínima inclusiva.
     * @param hasta fecha/hora máxima inclusiva.
     * @param page número de página basado en cero.
     * @param size tamaño de página (entre 1 y 50).
     * @param sort criterio {@code campo,direccion} permitido ({@code ocurridoEn}, {@code accion} o {@code recursoTipo}).
     * @return página de eventos provenientes de la vista consolidada de auditoría.
     * @throws org.springframework.web.server.ResponseStatusException 400 si paginación, texto u orden son inválidos; 401/403 sin rol {@code ADMIN} vigente.
     */
    PageDto<AdminDtos.AuditoriaItemOut> listarAuditoria(UUID actor, String q, String accion, String recursoTipo,
            UUID actorFiltro, Instant desde, Instant hasta, int page, int size, String sort);
}
