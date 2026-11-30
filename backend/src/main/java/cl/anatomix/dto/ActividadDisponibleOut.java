package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

/** Actividad propia elegible para vincular a un curso desde el selector «Añadir existente». */
public record ActividadDisponibleOut(
        UUID id,
        String titulo,
        String descripcion,
        String tipoPractica,
        String modo,
        String estado,
        UUID modeloId,
        String modeloNombre,
        String modeloSlug,
        int cantidadPreguntas,
        int cantidadEstructuras,
        int cantidadCursosVinculados,
        boolean compatibleConCurso,
        String motivoIncompatibilidad,
        Instant actualizadoEn) {}
