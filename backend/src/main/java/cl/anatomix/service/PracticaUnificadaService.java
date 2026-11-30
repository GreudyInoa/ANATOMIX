package cl.anatomix.service;

import cl.anatomix.dto.EntregarEvaluacionIn;
import cl.anatomix.dto.GuardarRespuestasIn;
import cl.anatomix.dto.GuardarRespuestasOut;
import cl.anatomix.dto.PracticaUnificadaDtos;
import java.util.UUID;

public interface PracticaUnificadaService {

    PracticaUnificadaDtos.ResumenOut resumen(UUID actor, UUID cursoId);

    PracticaUnificadaDtos.ActivoOut iniciarOReanudar(UUID actor, UUID cursoId);

    GuardarRespuestasOut guardarRespuestas(UUID actor, UUID cursoId, UUID intentoId, GuardarRespuestasIn entrada);

    PracticaUnificadaDtos.ResultadoOut entregar(UUID actor, UUID cursoId, UUID intentoId, EntregarEvaluacionIn entrada);

    PracticaUnificadaDtos.ResultadoOut resultado(UUID actor, UUID cursoId, UUID intentoId);
}
