package cl.anatomix.dto;

import java.util.List;
import java.util.UUID;

/** Respuesta paginada del módulo docente de estudiantes con métricas reales y filtro por curso. */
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
