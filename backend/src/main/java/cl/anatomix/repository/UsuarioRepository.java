package cl.anatomix.repository;

import java.util.Optional;
import java.util.UUID;
import cl.anatomix.entity.Usuario;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

public interface UsuarioRepository extends Repository<Usuario, UUID> {
    @EntityGraph(attributePaths = "roles")
    Optional<Usuario> findById(UUID id);

    @EntityGraph(attributePaths = "roles")
    Optional<Usuario> findByEmailNormalizado(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from Usuario u where u.id = :id")
    Optional<Usuario> bloquear(UUID id);

    @Query("select count(u) > 0 from Usuario u join u.roles r where r = 'ADMIN'")
    boolean existeAdministrador();

    // Evita que dos altas simultáneas desencadenen una excepción SQL con datos del correo.
    @Modifying
    @Query(value = """
        insert into usuario (id, email_normalizado, nombre, password_hash, estado)
        values (:id, :email, :nombre, :hash, 'ACTIVO')
        on conflict (email_normalizado) do nothing
        """, nativeQuery = true)
    int insertarSiDisponible(UUID id, String email, String nombre, String hash);
}
