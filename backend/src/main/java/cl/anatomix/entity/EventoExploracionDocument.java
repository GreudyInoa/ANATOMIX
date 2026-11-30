package cl.anatomix.entity;

import java.time.Instant;
import java.util.Map;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/** Evento técnico no sensible de exploración anatómica almacenado en MongoDB. */
@Document(collection = "evento_exploracion")
public class EventoExploracionDocument {
    @Id
    private String id;
    private String eventoId;
    private String usuarioId;
    private String sesionExploracionId;
    private String unidadId;
    private String organoSlug;
    private String modeloVersion;
    private String estructuraMeshKey;
    private String cursoId;
    private String tipoEvento;
    private Instant ocurridoEn;
    private int versionEsquema;
    private Map<String, Object> metadatos;

    protected EventoExploracionDocument() {}

    public EventoExploracionDocument(
            String eventoId,
            String usuarioId,
            String sesionExploracionId,
            String unidadId,
            String organoSlug,
            String modeloVersion,
            String estructuraMeshKey,
            String cursoId,
            String tipoEvento,
            Instant ocurridoEn,
            Map<String, Object> metadatos) {
        this.eventoId = eventoId;
        this.usuarioId = usuarioId;
        this.sesionExploracionId = sesionExploracionId;
        this.unidadId = unidadId;
        this.organoSlug = organoSlug;
        this.modeloVersion = modeloVersion;
        this.estructuraMeshKey = estructuraMeshKey;
        this.cursoId = cursoId;
        this.tipoEvento = tipoEvento;
        this.ocurridoEn = ocurridoEn;
        this.versionEsquema = 1;
        this.metadatos = metadatos;
    }

    public String getId() { return id; }
    public String getEventoId() { return eventoId; }
    public String getUsuarioId() { return usuarioId; }
    public String getSesionExploracionId() { return sesionExploracionId; }
    public String getUnidadId() { return unidadId; }
    public String getOrganoSlug() { return organoSlug; }
    public String getModeloVersion() { return modeloVersion; }
    public String getEstructuraMeshKey() { return estructuraMeshKey; }
    public String getCursoId() { return cursoId; }
    public String getTipoEvento() { return tipoEvento; }
    public Instant getOcurridoEn() { return ocurridoEn; }
    public int getVersionEsquema() { return versionEsquema; }
    public Map<String, Object> getMetadatos() { return metadatos; }
}
