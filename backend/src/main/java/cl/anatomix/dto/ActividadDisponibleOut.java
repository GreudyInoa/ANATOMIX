package cl.anatomix.dto;

import java.time.Instant;
import java.util.UUID;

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
        Integer preguntasObjetivo,
        int cantidadEstructuras,
        int cantidadCursosVinculados,
        boolean compatibleConCurso,
        String motivoIncompatibilidad,
        Instant actualizadoEn) {}
