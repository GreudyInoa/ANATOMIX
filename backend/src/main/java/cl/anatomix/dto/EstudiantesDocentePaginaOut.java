package cl.anatomix.dto;

import java.util.List;
import java.util.UUID;

/**
 * Respuesta paginada del módulo docente de estudiantes con métricas reales y filtro por curso.
 *
 * @param items lista de inscripciones estudiantiles de la página actual.
 * @param page número de página basado en cero.
 * @param size tamaño de página solicitado.
 * @param totalElements total de inscripciones que cumplen el filtro.
 * @param totalPages total de páginas disponibles.
 * @param resumen métricas consolidadas de estudiantes, cursos y aprobaciones del docente.
 * @param cursosDisponibles lista de cursos activos del docente disponibles para filtrar.
 */
public record EstudiantesDocentePaginaOut(
        List<EstudianteDocenteOut> items,
        int page,
        int size,
        long totalElements,
        int totalPages,
        Resumen resumen,
        List<CursoOpcion> cursosDisponibles) {

    public record Resumen(
            long estudiantesUnicos,
            long inscripcionesActivas,
            long cursosActivos,
            long cursosTotales,
            long aprobados) {}

    public record CursoOpcion(
            UUID id,
            String nombre,
            String estado) {}
}
