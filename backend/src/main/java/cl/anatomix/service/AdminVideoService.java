package cl.anatomix.service;

import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.PageDto;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

public interface AdminVideoService {
    PageDto<AdminDtos.VideoOut> listar(UUID actor, String q, String estado, UUID unidadId, UUID estructuraId, Pageable pagina);
    AdminDtos.VideoOut crear(UUID actor, AdminDtos.VideoIn entrada);
    AdminDtos.VideoOut detalle(UUID actor, UUID id);
    AdminDtos.VideoOut editar(UUID actor, UUID id, AdminDtos.VideoIn entrada);
    AdminDtos.VideoOut cambiarEstado(UUID actor, UUID id, long version, String accion);
    void eliminar(UUID actor, UUID id);
    PageDto<AdminDtos.VideoOut> listarPublicados(
            UUID actor,
            UUID unidadId,
            UUID estructuraId,
            String estructuraMeshKey,
            boolean soloGenerales,
            String q,
            Pageable pagina);
}
