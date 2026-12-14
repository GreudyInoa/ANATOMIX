package cl.anatomix.dto;

import java.util.List;
import java.util.UUID;

/** Cursos asociados a una actividad consultables por el docente (incluye cursos en papelera). */
public record ActividadCursosAsociadosOut(int totalCursos, int cursosNoVisibles, boolean conResultados,
        List<CursoAsociado> cursos) {

    public record CursoAsociado(UUID id, String nombre, String estado) {}
}
