package cl.anatomix.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.hibernate.annotations.BatchSize;

/**
 * Actividad educativa evaluable heredada de {@link RecursoEducativo} por JOINED.
 * Soporta actividades públicas independientes ({@code modo = PUBLICA}) y prácticas creadas
 * para un curso privado ({@code modo = CURSO}), reutilizables entre cursos propios vía {@link CursoActividad}.
 */
@Entity
@Table(name = "actividad")
@PrimaryKeyJoinColumn(name = "id")
public class Actividad extends RecursoEducativo {
    public static final UUID OJO_ID = UUID.fromString("00000000-0000-0000-0000-000000000001");
    public static final String TIPO_RECURSO = "ACTIVIDAD";
    public static final String TIPO_EXAMEN_CURSO = "EXAMEN_CURSO";
    public static final String ESTADO_BORRADOR = "BORRADOR";
    public static final String ESTADO_PUBLICADA = "PUBLICADA";
    public static final String ESTADO_ARCHIVADA = "ARCHIVADA";
    public static final String ESTADO_ELIMINADA = "ELIMINADA";
    public static final String MODO_PUBLICA = "PUBLICA";
    public static final String MODO_CURSO = "CURSO";
    public static final String MODO_EXAMEN_CURSO = "EXAMEN_CURSO";
    public static final String ORIGEN_DOCENTE = "DOCENTE";
    public static final String ORIGEN_ADMIN = "ADMIN";
    public static final String PRACTICA_QUIZ = "QUIZ";
    public static final String PRACTICA_VERDADERO_FALSO = "VERDADERO_FALSO";
    public static final String PRACTICA_MIXTA = "MIXTA";
    public static final String PRACTICA_EXAMEN = "EXAMEN";

    @Column(name = "unidad_id", nullable = false)
    private UUID unidadId;

    @Column(nullable = false)
    private String modo;

    @Column(nullable = false, length = 20)
    private String origen = ORIGEN_DOCENTE;

    @Column(name = "tipo_practica", nullable = false, length = 30)
    private String tipoPractica;

    @Column(name = "modelo_id")
    private UUID modeloId;

    @Column(name = "preguntas_objetivo")
    private Integer preguntasObjetivo;

    @Column(name = "disponible_biblioteca", nullable = false)
    private boolean disponibleBiblioteca = true;

    @Column(name = "tiempo_limite_minutos")
    private Integer tiempoLimiteMinutos;

    @Column(name = "intentos_permitidos")
    private Integer intentosPermitidos;

    @Column(name = "porcentaje_aprobacion")
    private Integer porcentajeAprobacion;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "actividad_estructura",
            joinColumns = @JoinColumn(name = "actividad_id"),
            inverseJoinColumns = @JoinColumn(name = "estructura_id"))
    @BatchSize(size = 50)
    private Set<EstructuraAnatomica> estructuras = new HashSet<>();

    @OneToMany(mappedBy = "actividad", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orden ASC")
    private List<Pregunta> preguntas = new ArrayList<>();

    protected Actividad() {}

    /** Constructor para actividades públicas del ojo (flujo general existente). */
    public Actividad(UUID docenteId, String titulo, String descripcion) {
        this.id = UUID.randomUUID();
        this.tipo = TIPO_RECURSO;
        this.estado = ESTADO_BORRADOR;
        this.modo = MODO_PUBLICA;
        this.origen = ORIGEN_DOCENTE;
        this.tipoPractica = PRACTICA_QUIZ;
        this.unidadId = OJO_ID;
        this.docenteId = docenteId;
        this.creadoEn = Instant.now();
        this.actualizadoEn = this.creadoEn;
        this.actualizadoPor = docenteId;
        editarTexto(titulo, descripcion);
    }

    public static Actividad crearGeneralAdmin(UUID adminId, String titulo, String descripcion,
            String tipoPractica, UUID unidadId, UUID modeloId, Set<EstructuraAnatomica> estructuras) {
        Actividad nueva = new Actividad();
        nueva.id = UUID.randomUUID();
        nueva.tipo = TIPO_RECURSO;
        nueva.estado = ESTADO_BORRADOR;
        nueva.modo = MODO_PUBLICA;
        nueva.origen = ORIGEN_ADMIN;
        nueva.docenteId = adminId;
        nueva.cursoId = null;
        nueva.creadoEn = Instant.now();
        nueva.editarPractica(adminId, titulo, descripcion, tipoPractica, unidadId, modeloId, estructuras);
        return nueva;
    }

    /** Crea una práctica educativa exclusiva inicial de un curso privado del docente. */
    public static Actividad crearParaCurso(UUID docenteId, UUID cursoId, String titulo, String descripcion,
            String tipoPractica, UUID unidadId, UUID modeloId, Set<EstructuraAnatomica> estructuras) {
        Actividad nueva = new Actividad();
        nueva.id = UUID.randomUUID();
        nueva.tipo = TIPO_RECURSO;
        nueva.estado = ESTADO_BORRADOR;
        nueva.modo = MODO_CURSO;
        nueva.docenteId = docenteId;
        nueva.cursoId = cursoId;
        nueva.creadoEn = Instant.now();
        nueva.editarPractica(docenteId, titulo, descripcion, tipoPractica, unidadId, modeloId, estructuras);
        return nueva;
    }

    /** Crea una copia independiente de una actividad existente para un curso concreto. */
    public static Actividad crearCopiaParaCurso(UUID docenteId, UUID cursoId, Actividad origen,
            String tituloCopia, boolean guardarEnBiblioteca, Integer preguntasObjetivo) {
        Actividad copia = new Actividad();
        copia.id = UUID.randomUUID();
        copia.tipo = TIPO_RECURSO;
        copia.estado = ESTADO_BORRADOR;
        copia.modo = MODO_CURSO;
        copia.origen = ORIGEN_DOCENTE;
        copia.docenteId = docenteId;
        copia.cursoId = guardarEnBiblioteca ? null : cursoId;
        copia.disponibleBiblioteca = guardarEnBiblioteca;
        copia.creadoEn = Instant.now();
        copia.preguntasObjetivo = preguntasObjetivo;
        copia.editarPractica(
                docenteId,
                tituloCopia,
                origen.getDescripcion(),
                origen.getTipoPractica(),
                origen.getUnidadId(),
                origen.getModeloId(),
                new HashSet<>(origen.getEstructuras()));
        return copia;
    }

    /** Crea el examen final exclusivo de un curso privado del docente (herencia JOINED). */
    public static Actividad crearExamenParaCurso(UUID docenteId, UUID cursoId, String titulo, String instrucciones,
            Integer tiempoLimiteMinutos, Integer intentosPermitidos, Integer porcentajeAprobacion) {
        Actividad examen = new Actividad();
        examen.id = UUID.randomUUID();
        examen.tipo = TIPO_EXAMEN_CURSO;
        examen.estado = ESTADO_BORRADOR;
        examen.modo = MODO_EXAMEN_CURSO;
        examen.tipoPractica = PRACTICA_EXAMEN;
        examen.unidadId = OJO_ID;
        examen.docenteId = docenteId;
        examen.cursoId = cursoId;
        examen.creadoEn = Instant.now();
        examen.editarExamen(docenteId, titulo, instrucciones, tiempoLimiteMinutos, intentosPermitidos,
                porcentajeAprobacion);
        return examen;
    }

    @Override
    public UUID getUnidadId() { return unidadId; }
    public String getModo() { return modo; }
    public String getOrigen() { return origen; }
    public String getTipoPractica() { return tipoPractica; }
    public UUID getModeloId() { return modeloId; }
    public Integer getPreguntasObjetivo() { return preguntasObjetivo; }
    public void configurarPreguntasObjetivo(int cantidad) { this.preguntasObjetivo = cantidad; }
    public boolean isDisponibleBiblioteca() { return disponibleBiblioteca; }

    public void guardarEnBiblioteca(UUID actor) {
        guardarEnBiblioteca(actor, null);
    }

    public void guardarEnBiblioteca(UUID actor, String nuevoTitulo) {
        if (nuevoTitulo != null && !nuevoTitulo.isBlank()) {
            this.titulo = nuevoTitulo.trim();
        }
        this.disponibleBiblioteca = true;
        this.cursoId = null;
        tocar(actor);
    }
    public Integer getTiempoLimiteMinutos() { return tiempoLimiteMinutos; }
    public Integer getIntentosPermitidos() { return intentosPermitidos; }
    public Integer getPorcentajeAprobacion() { return porcentajeAprobacion; }
    public Set<EstructuraAnatomica> getEstructuras() { return estructuras; }
    public List<Pregunta> getPreguntas() { return preguntas; }

    /** Actualiza configuración del examen final del curso sin publicar automáticamente. */
    public void editarExamen(UUID actor, String titulo, String instrucciones,
            Integer tiempoLimiteMinutos, Integer intentosPermitidos, Integer porcentajeAprobacion) {
        this.titulo = titulo.trim();
        this.descripcion = instrucciones == null ? "" : instrucciones.trim();
        this.tiempoLimiteMinutos = tiempoLimiteMinutos;
        this.intentosPermitidos = intentosPermitidos;
        this.porcentajeAprobacion = porcentajeAprobacion;
        tocar(actor);
    }

    public void agregarPregunta(Pregunta pregunta, UUID actor) {
        pregunta.asignar(this);
        this.preguntas.add(pregunta);
        tocar(actor);
    }

    public void marcarActualizado(UUID actor) {
        tocar(actor);
    }

    public void editarTexto(String titulo, String descripcion) {
        this.titulo = titulo.trim();
        this.descripcion = descripcion.trim();
        this.actualizadoEn = Instant.now();
    }

    /** Actualiza los metadatos editoriales y la vinculación anatómica de la práctica. */
    public void editarPractica(UUID actor, String titulo, String descripcion, String tipoPractica,
            UUID unidadId, UUID modeloId, Set<EstructuraAnatomica> nuevasEstructuras) {
        this.titulo = titulo.trim();
        this.descripcion = descripcion.trim();
        this.tipoPractica = tipoPractica;
        this.unidadId = unidadId != null ? unidadId : OJO_ID;
        this.modeloId = modeloId;
        if (modeloId == null || nuevasEstructuras == null || nuevasEstructuras.isEmpty()) {
            this.estructuras.clear();
        } else {
            this.estructuras.retainAll(nuevasEstructuras);
            this.estructuras.addAll(nuevasEstructuras);
        }
        tocar(actor);
    }

    /** Retira la exclusividad de curso cuando la actividad pasa a ser compartida o independiente (D18). */
    public void desasociarExclusividadCurso(UUID actor) {
        if (this.cursoId != null) {
            this.cursoId = null;
            tocar(actor);
        }
    }

    public void reemplazarPreguntas(List<Pregunta> nuevas) {
        preguntas.clear();
        for (Pregunta pregunta : nuevas) {
            pregunta.asignar(this);
            preguntas.add(pregunta);
        }
        this.actualizadoEn = Instant.now();
    }

    public void publicar(UUID actor, boolean publicar) {
        this.estado = publicar ? ESTADO_PUBLICADA : ESTADO_BORRADOR;
        tocar(actor);
    }

    public void cambiarEstadoAdmin(String nuevoEstado, UUID actor) {
        this.estado = nuevoEstado;
        if (!ESTADO_ELIMINADA.equals(nuevoEstado)) {
            this.eliminadoEn = null;
            this.eliminadoPor = null;
        }
        tocar(actor);
    }

    public void eliminar(UUID actor) {
        marcarEliminado(actor);
    }
}
