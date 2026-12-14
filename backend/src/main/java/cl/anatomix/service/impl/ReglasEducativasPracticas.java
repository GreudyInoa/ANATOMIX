package cl.anatomix.service.impl;

import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.Curso;
import cl.anatomix.repository.CursoActividadRepository;
import cl.anatomix.service.MotorPreguntasService;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

final class ReglasEducativasPracticas {
    static final int MIN_PREGUNTAS = 1;
    static final int MAX_PREGUNTAS = 20;

    private ReglasEducativasPracticas() {}

    static void validarCompletas(Curso curso, CursoActividadRepository vinculos, MotorPreguntasService motor) {
        if (!curso.usaPracticasPorModelo()) return;
        if (curso.getModelos().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona un modelo anatómico para el curso.");
        }
        Set<UUID> modelosCurso = curso.getModelos().stream()
                .map(m -> m.getModeloId())
                .collect(Collectors.toSet());
        List<Actividad> activas = vinculos.findActivasPorCurso(curso.getId()).stream()
                .map(vinculo -> vinculo.getActividad())
                .toList();
        if (activas.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Configura la práctica del curso con entre 1 y 20 preguntas.");
        }
        int totalPreguntas = 0;
        for (Actividad actividad : activas) {
            if (actividad.getModeloId() == null || !modelosCurso.contains(actividad.getModeloId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "La práctica «" + actividad.getTitulo() + "» no corresponde a un modelo seleccionado en el curso.");
            }
            int objetivo = actividad.getPreguntasObjetivo() == null ? MAX_PREGUNTAS : actividad.getPreguntasObjetivo();
            int actual = actividad.getPreguntas().size();
            if (actual != objetivo) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "La práctica «" + actividad.getTitulo() + "» tiene " + actual + " de " + objetivo
                                + " preguntas; faltan " + Math.max(0, objetivo - actual) + ".");
            }
            motor.validarListaPreguntas(actividad.getPreguntas().stream()
                    .map(ReglasEducativasExamen::entrada).toList(), objetivo, objetivo);
            totalPreguntas += actual;
        }
        if (totalPreguntas < MIN_PREGUNTAS || totalPreguntas > MAX_PREGUNTAS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La práctica del curso debe tener entre 1 y 20 preguntas en total (actuales: "
                            + totalPreguntas + ").");
        }
    }
}
