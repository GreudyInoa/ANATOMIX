package cl.anatomix.service;

import cl.anatomix.dto.ActividadDisponibleOut;
import cl.anatomix.dto.AsociarPracticasIn;
import cl.anatomix.dto.OrdenPracticaIn;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.PracticaCursoIn;
import cl.anatomix.dto.PracticaCursoOut;
import cl.anatomix.dto.ReordenarIdsIn;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;

/** Gestión transaccional de prácticas educativas asociadas a cursos privados docentes. */
public interface PracticaCursoService {

    PageDto<PracticaCursoOut> listar(UUID actor, UUID cursoId, String q, String tipo, UUID modeloId, Pageable pagina);

    PracticaCursoOut detalle(UUID actor, UUID cursoId, UUID actividadId);

    PracticaCursoOut crear(UUID actor, UUID cursoId, PracticaCursoIn entrada);

    PracticaCursoOut editar(UUID actor, UUID cursoId, UUID actividadId, PracticaCursoIn entrada);

    PracticaCursoOut actualizarOrden(UUID actor, UUID cursoId, UUID actividadId, OrdenPracticaIn entrada);

    List<PracticaCursoOut> reordenar(UUID actor, UUID cursoId, ReordenarIdsIn entrada);

    PageDto<ActividadDisponibleOut> disponibles(UUID actor, UUID cursoId, String q, String tipo, UUID modeloId,
            Pageable pagina);

    List<PracticaCursoOut> asociarExistentes(UUID actor, UUID cursoId, AsociarPracticasIn entrada);

    void retirarDelCurso(UUID actor, UUID cursoId, UUID actividadId);

    void eliminarExclusiva(UUID actor, UUID cursoId, UUID actividadId, long version);
}
