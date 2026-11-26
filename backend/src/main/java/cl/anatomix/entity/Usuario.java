package cl.anatomix.entity;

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

    @ElementCollection
    @CollectionTable(name = "usuario_rol", joinColumns = @JoinColumn(name = "usuario_id"))
    @Column(name = "rol", nullable = false)
    private Set<String> roles = new HashSet<>();

    protected Usuario() {}

    public UUID getId() { return id; }
    public String getNombre() { return nombre; }
    public String getPasswordHash() { return passwordHash; }
    public boolean estaActivo() { return "ACTIVO".equals(estado); }
    public Set<String> getRoles() { return Set.copyOf(roles); }
    public void concederRol(String rol) { roles.add(rol); }
}
