package cl.anatomix.service;

import cl.anatomix.dto.ActividadIn;
import cl.anatomix.dto.ActividadOut;
import cl.anatomix.dto.PageDto;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

public interface AdminActividadService {
    PageDto<ActividadOut> listar(UUID actor, String q, String estado, UUID unidadId, Pageable pagina);
    ActividadOut crear(UUID actor, ActividadIn entrada);
    ActividadOut detalle(UUID actor, UUID id);
    ActividadOut editar(UUID actor, UUID id, ActividadIn entrada);
    ActividadOut cambiarEstado(UUID actor, UUID id, long version, String accion);
    void eliminar(UUID actor, UUID id);
}
