package cl.anatomix.service;

import cl.anatomix.dto.EntregarEvaluacionIn;
import cl.anatomix.dto.EvaluacionResumenEstudianteOut;
import cl.anatomix.dto.GuardarRespuestasIn;
import cl.anatomix.dto.GuardarRespuestasOut;
import cl.anatomix.dto.IntentoEvaluacionActivoOut;
import cl.anatomix.dto.IntentoEvaluacionResultadoOut;
import java.util.UUID;

public interface EvaluacionIntentoService {

    EvaluacionResumenEstudianteOut resumen(UUID actor, UUID actividadId, UUID cursoId, boolean soloExamen);

    EvaluacionResumenEstudianteOut resumenExamenCurso(UUID actor, UUID cursoId);

    IntentoEvaluacionActivoOut iniciar(UUID actor, UUID actividadId);

    IntentoEvaluacionActivoOut iniciarOReanudar(UUID actor, UUID actividadId, UUID cursoId, boolean soloExamen);

    IntentoEvaluacionActivoOut iniciarOReanudarExamenCurso(UUID actor, UUID cursoId);

    GuardarRespuestasOut guardarRespuestas(UUID actor, UUID actividadId, UUID intentoId, UUID cursoId,
            GuardarRespuestasIn entrada);

    IntentoEvaluacionResultadoOut entregar(UUID actor, UUID actividadId, UUID intentoId, EntregarEvaluacionIn entrada);

    IntentoEvaluacionResultadoOut entregarEnContexto(UUID actor, UUID actividadId, UUID intentoId, UUID cursoId,
            EntregarEvaluacionIn entrada);

    IntentoEvaluacionResultadoOut resultado(UUID actor, UUID actividadId, UUID intentoId, UUID cursoId);
}
