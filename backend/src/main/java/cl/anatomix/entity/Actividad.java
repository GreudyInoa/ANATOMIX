package cl.anatomix.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "actividad")
@PrimaryKeyJoinColumn(name = "id")
public class Actividad extends RecursoEducativo {
    public static final UUID OJO_ID = UUID.fromString("00000000-0000-0000-0000-000000000001");
    @Column(name = "unidad_id", nullable = false) private UUID unidadId;
    @Column(nullable = false) private String modo;
    @OneToMany(mappedBy = "actividad", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orden ASC") private List<Pregunta> preguntas = new ArrayList<>();

    protected Actividad() {}
    public Actividad(UUID docenteId, String titulo, String descripcion) {
        id = UUID.randomUUID(); tipo = "ACTIVIDAD"; estado = "BORRADOR"; modo = "PUBLICA";
        unidadId = OJO_ID; this.docenteId = docenteId;
        creadoEn = Instant.now(); actualizadoEn = creadoEn;
        editarTexto(titulo, descripcion);
    }
    public UUID getUnidadId() { return unidadId; }
    public List<Pregunta> getPreguntas() { return preguntas; }
    public void editarTexto(String titulo, String descripcion) {
        this.titulo = titulo.trim(); this.descripcion = descripcion.trim(); actualizadoEn = Instant.now();
    }
    public void reemplazarPreguntas(List<Pregunta> nuevas) {
        preguntas.clear();
        for (Pregunta pregunta : nuevas) { pregunta.asignar(this); preguntas.add(pregunta); }
        actualizadoEn = Instant.now();
    }
    public void publicar(boolean publicar) {
        estado = publicar ? "PUBLICADA" : "BORRADOR"; actualizadoEn = Instant.now();
    }
    public void eliminar(UUID actor) {
        estado = "ELIMINADA"; eliminadoEn = Instant.now(); eliminadoPor = actor; actualizadoEn = eliminadoEn;
    }
}
