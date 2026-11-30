package cl.anatomix.service;

import cl.anatomix.dto.*;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

/** Contrato de edición docente y realización estudiantil con permisos por recurso. */
public interface ActividadService {
    PageDto<ActividadOut> propias(UUID actor, String q, String estado, String tipo, UUID modeloId, Pageable pagina);
    ActividadOut crear(UUID actor, ActividadIn entrada);
    ActividadOut detalleDocente(UUID actor, UUID id);
    ActividadOut editar(UUID actor, UUID id, ActividadIn entrada);
    void eliminar(UUID actor, UUID id);
    ActividadOut publicar(UUID actor, UUID id, long version, boolean publicada);
    PageDto<ActividadOut> publicadas(String q, Pageable pagina);
    ActividadOut detallePublico(UUID id);
    IntentoActividadOut responder(UUID actor, UUID id, IntentoActividadIn entrada);
}
