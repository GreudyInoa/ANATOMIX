package cl.anatomix.service;

import cl.anatomix.dto.CursoEstudianteOut;
import cl.anatomix.dto.InscripcionCursoOut;
import cl.anatomix.dto.InscripcionResumenOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.PresentacionInvitacionOut;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

public interface InscripcionCursoService {

    record ResultadoInscripcion(InscripcionCursoOut inscripcion, boolean creada) {}

    PresentacionInvitacionOut previsualizar(UUID actor, String codigo);

    ResultadoInscripcion inscribirse(UUID actor, String codigo);

    PageDto<InscripcionResumenOut> misInscripciones(UUID actor, String q, Pageable pagina);

    CursoEstudianteOut detalleCursoInscrito(UUID actor, UUID cursoId);

    RecursoCursoService.DescargaMaterial descargarArchivoCursoInscrito(UUID actor, UUID cursoId, UUID recursoId);
}
