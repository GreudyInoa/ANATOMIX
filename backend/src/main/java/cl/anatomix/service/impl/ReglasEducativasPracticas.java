package cl.anatomix.service.impl;

import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.Curso;
import cl.anatomix.repository.CursoActividadRepository;
import cl.anatomix.service.MotorPreguntasService;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

final class ReglasEducativasPracticas {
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
        for (Actividad actividad : activas) {
            if (actividad.getModeloId() == null || !modelosCurso.contains(actividad.getModeloId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "La práctica «" + actividad.getTitulo() + "» no corresponde a un modelo seleccionado en el curso.");
            }
        }
        Map<UUID, Actividad> porModelo = activas.stream()
                .collect(Collectors.toMap(Actividad::getModeloId, actividad -> actividad, (primera, segunda) -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Un modelo anatómico tiene más de una práctica.");
                }));
        long sinPractica = modelosCurso.stream().filter(id -> !porModelo.containsKey(id)).count();
        if (sinPractica > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, sinPractica == 1
                    ? "Falta la práctica de un modelo anatómico del curso."
                    : "Faltan las prácticas de " + sinPractica + " modelos anatómicos del curso.");
        }
        for (UUID modeloId : modelosCurso) {
            Actividad actividad = porModelo.get(modeloId);
            int objetivo = actividad.getPreguntasObjetivo() == null ? 20 : actividad.getPreguntasObjetivo();
            int actual = actividad.getPreguntas().size();
            if (actual != objetivo) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "La práctica «" + actividad.getTitulo() + "» tiene " + actual + " de " + objetivo
                                + " preguntas; faltan " + Math.max(0, objetivo - actual) + ".");
            }
            motor.validarListaPreguntas(actividad.getPreguntas().stream()
                    .map(ReglasEducativasExamen::entrada).toList(), objetivo, objetivo);
        }
    }
}
