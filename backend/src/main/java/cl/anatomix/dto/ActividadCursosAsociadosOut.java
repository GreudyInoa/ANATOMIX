package cl.anatomix.dto;

import java.util.List;
import java.util.UUID;

/**
 * Cursos que utilizan una actividad y que el docente puede consultar. Los cursos en papelera cuentan como asociaciones.
 *
 * @param totalCursos cantidad de cursos que conservan un vínculo con la actividad.
 * @param cursosNoVisibles vínculos con cursos que el docente no tiene permiso de consultar.
 * @param conResultados indica si la actividad conserva intentos o resultados académicos.
 * @param cursos cursos consultables, ordenados por nombre.
 */
public record ActividadCursosAsociadosOut(int totalCursos, int cursosNoVisibles, boolean conResultados,
        List<CursoAsociado> cursos) {

    public record CursoAsociado(UUID id, String nombre, String estado) {}
}
