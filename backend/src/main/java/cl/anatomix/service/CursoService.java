package cl.anatomix.service;

import cl.anatomix.dto.CursoIn;
import cl.anatomix.dto.CursoOut;
import cl.anatomix.dto.PageDto;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

/** Gestión de cursos propios del docente vigente, con papelera y restauración. */
public interface CursoService {
    PageDto<CursoOut> propios(UUID actor, String q, String estado, Pageable pagina);

    PageDto<CursoOut> papelera(UUID actor, String q, Pageable pagina);

    CursoOut crear(UUID actor, CursoIn entrada);

    CursoOut detalle(UUID actor, UUID id);

    CursoOut editar(UUID actor, UUID id, CursoIn entrada);

    CursoOut cambiarEstado(UUID actor, UUID id, long version, String estado);

    void eliminar(UUID actor, UUID id, long version);

    CursoOut restaurar(UUID actor, UUID id, long version);
}
