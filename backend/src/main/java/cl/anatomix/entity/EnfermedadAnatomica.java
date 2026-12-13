package cl.anatomix.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "enfermedad_anatomica")
public class EnfermedadAnatomica {
    @Id private String id;
    @Column(nullable = false, columnDefinition = "text") private String contenido;
    @Column(name = "medlineplus_id", unique = true) private String medlineplusId;
    @Column(length = 220) private String nombre;
    @Column(columnDefinition = "text") private String resumen;
    @Column(name = "url_fuente", length = 500) private String urlFuente;
    @Column(name = "consultado_en") private Instant consultadoEn;
    protected EnfermedadAnatomica() {}
    public EnfermedadAnatomica(String medlineplusId, String nombre, String resumen, String urlFuente, Instant consultadoEn, String contenido) {
        this.id = UUID.randomUUID().toString();
        this.medlineplusId = medlineplusId;
        actualizar(nombre, resumen, urlFuente, consultadoEn, contenido);
    }
    public String getId() { return id; }
    public String getContenido() { return contenido; }
    public String getMedlineplusId() { return medlineplusId; }
    public String getNombre() { return nombre; }
    public String getResumen() { return resumen; }
    public String getUrlFuente() { return urlFuente; }
    public Instant getConsultadoEn() { return consultadoEn; }
    public void actualizar(String nuevoNombre, String nuevoResumen, String nuevaUrl, Instant consulta, String nuevoContenido) {
        nombre = nuevoNombre;
        resumen = nuevoResumen;
        urlFuente = nuevaUrl;
        consultadoEn = consulta;
        contenido = nuevoContenido;
    }
}
