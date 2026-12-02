package cl.anatomix.service;

import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import java.time.Instant;
import java.util.UUID;

public interface AdminPanelService {
    AdminDtos.ResumenPanelOut resumen(UUID actor);
    PageDto<AdminDtos.UsuarioItemOut> listarUsuarios(UUID actor, String q, String rol, String estado, int page, int size, String sort);
    AdminDtos.UsuarioDetalleOut detalleUsuario(UUID actor, UUID usuarioId);
    AdminDtos.CatalogoAdminOut catalogo(UUID actor);
    PageDto<AdminDtos.PapeleraItemOut> listarPapelera(UUID actor, String tipo, String q, int page, int size, String sort);
    AdminDtos.RestauradoOut restaurarPapelera(UUID actor, String tipo, UUID recursoId);
    PageDto<AdminDtos.AuditoriaItemOut> listarAuditoria(UUID actor, String q, String accion, String recursoTipo,
            UUID actorFiltro, Instant desde, Instant hasta, int page, int size, String sort);
}
