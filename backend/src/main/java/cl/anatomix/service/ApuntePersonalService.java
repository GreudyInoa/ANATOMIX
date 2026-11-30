package cl.anatomix.service;

import cl.anatomix.dto.ApunteIn;
import cl.anatomix.dto.ApunteOut;
import cl.anatomix.dto.PageDto;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

public interface ApuntePersonalService {

    PageDto<ApunteOut> listar(UUID actor, String q, String categoria, boolean eliminados, Pageable pagina);

    ApunteOut detalle(UUID actor, UUID apunteId);

    ApunteOut crear(UUID actor, ApunteIn entrada);

    ApunteOut editar(UUID actor, UUID apunteId, ApunteIn entrada);

    void eliminar(UUID actor, UUID apunteId, Long version);

    ApunteOut restaurar(UUID actor, UUID apunteId, Long version);
}
