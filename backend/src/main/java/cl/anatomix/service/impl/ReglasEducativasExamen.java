package cl.anatomix.service.impl;

import cl.anatomix.dto.PreguntaMotorIn;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.Pregunta;
import cl.anatomix.service.MotorPreguntasService;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

final class ReglasEducativasExamen {
    static final int PREGUNTAS_EXACTAS = 20;

    private ReglasEducativasExamen() {}

    static void validarCompleto(Actividad examen, MotorPreguntasService motor) {
        if (examen == null || examen.getPreguntas().size() != PREGUNTAS_EXACTAS) {
            int actuales = examen == null ? 0 : examen.getPreguntas().size();
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El examen final requiere exactamente 20 preguntas válidas (actuales: " + actuales + ").");
        }
        List<PreguntaMotorIn> preguntas = examen.getPreguntas().stream()
                .map(ReglasEducativasExamen::entrada)
                .toList();
        motor.validarListaPreguntas(preguntas, PREGUNTAS_EXACTAS, PREGUNTAS_EXACTAS);
    }

    static PreguntaMotorIn entrada(Pregunta pregunta) {
        return new PreguntaMotorIn(pregunta.getTipo(), pregunta.getEnunciado(), pregunta.getExplicacion(),
                pregunta.getPuntos(), pregunta.isSeleccionMultiple(), pregunta.getOpciones().stream()
                        .map(opcion -> new PreguntaMotorIn.OpcionIn(opcion.getTexto(), opcion.isCorrecta()))
                        .toList());
    }
}
