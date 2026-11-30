package cl.anatomix.entity;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;

@Entity
public class Usuario {
    @Id
    private UUID id;
    @Column(nullable = false)
    private String nombre;
    @Column(name = "email_normalizado", nullable = false)
    private String emailNormalizado;
    @Column(name = "password_hash", nullable = false)
    private String passwordHash;
    @Column(nullable = false)
    private String estado;
    @Column(name = "creado_en", nullable = false, updatable = false)
    private Instant creadoEn;
    @Column(name = "epoca_sesion", nullable = false)
    private long epocaSesion;

    @ElementCollection
    @CollectionTable(name = "usuario_rol", joinColumns = @JoinColumn(name = "usuario_id"))
    @Column(name = "rol", nullable = false)
    private Set<String> roles = new HashSet<>();

    protected Usuario() {}

    public UUID getId() { return id; }
    public String getNombre() { return nombre; }
    public String getEmailNormalizado() { return emailNormalizado; }
    public String getPasswordHash() { return passwordHash; }
    public String getEstado() { return estado; }
    public Instant getCreadoEn() { return creadoEn; }
    public boolean estaActivo() { return "ACTIVO".equals(estado); }
    public Set<String> getRoles() { return Set.copyOf(roles); }
    public void concederRol(String rol) { roles.add(rol); }
    public void actualizarPerfil(String nombre, String emailNormalizado) {
        this.nombre = nombre;
        this.emailNormalizado = emailNormalizado;
    }
    public void cambiarPassword(String passwordHash) { this.passwordHash = passwordHash; }
    public long getEpocaSesion() { return epocaSesion; }
    /** Reemplaza el hash e invalida toda sesión emitida con una época anterior. */
    public void recuperarAcceso(String passwordHash) {
        this.passwordHash = passwordHash;
        this.epocaSesion++;
    }
}
