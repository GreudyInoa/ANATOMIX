package cl.anatomix.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record CursoOut(UUID id, String nombre, String descripcion, String estado, UUID docenteId, long version,
        Instant creadoEn, Instant actualizadoEn, Instant eliminadoEn, Instant restauradoEn,
        Integer duracionSemanas, List<SeleccionAnatomica> seleccionesAnatomicas, long cantidadInscritos,
        Instant expiraEn, boolean restauracionVencida) {

    public CursoOut(UUID id, String nombre, String descripcion, String estado, UUID docenteId, long version,
            Instant creadoEn, Instant actualizadoEn, Instant eliminadoEn, Instant restauradoEn,
            Integer duracionSemanas, List<SeleccionAnatomica> seleccionesAnatomicas) {
        this(id, nombre, descripcion, estado, docenteId, version, creadoEn, actualizadoEn, eliminadoEn,
                restauradoEn, duracionSemanas, seleccionesAnatomicas, 0L, null, false);
    }

    public CursoOut(UUID id, String nombre, String descripcion, String estado, UUID docenteId, long version,
            Instant creadoEn, Instant actualizadoEn, Instant eliminadoEn, Instant restauradoEn,
            Integer duracionSemanas, List<SeleccionAnatomica> seleccionesAnatomicas, long cantidadInscritos) {
        this(id, nombre, descripcion, estado, docenteId, version, creadoEn, actualizadoEn, eliminadoEn,
                restauradoEn, duracionSemanas, seleccionesAnatomicas, cantidadInscritos, null, false);
    }

    public record SeleccionAnatomica(UUID modeloId, List<UUID> estructuraIds) {}
}
