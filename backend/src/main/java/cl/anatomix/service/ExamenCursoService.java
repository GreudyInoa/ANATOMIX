package cl.anatomix.service;

import cl.anatomix.dto.ExamenConfigIn;
import cl.anatomix.dto.ExamenCursoOut;
import cl.anatomix.dto.PreguntaExamenUpdateIn;
import cl.anatomix.dto.PreguntaMotorIn;
import cl.anatomix.dto.ReordenarExamenPreguntasIn;
import java.util.UUID;

/** Gestión transaccional del examen final de un curso privado docente. */
public interface ExamenCursoService {

    ExamenCursoOut obtener(UUID actor, UUID cursoId);

    ExamenCursoOut guardarConfiguracion(UUID actor, UUID cursoId, ExamenConfigIn entrada);

    ExamenCursoOut agregarPregunta(UUID actor, UUID cursoId, PreguntaMotorIn entrada);

    ExamenCursoOut editarPregunta(UUID actor, UUID cursoId, UUID preguntaId, PreguntaExamenUpdateIn entrada);

    ExamenCursoOut eliminarPregunta(UUID actor, UUID cursoId, UUID preguntaId, long version);

    ExamenCursoOut reordenarPreguntas(UUID actor, UUID cursoId, ReordenarExamenPreguntasIn entrada);

    ExamenCursoOut finalizar(UUID actor, UUID cursoId, ExamenConfigIn entrada);
}
