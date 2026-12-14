package cl.anatomix.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import cl.anatomix.entity.Usuario;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

public interface UsuarioRepository extends Repository<Usuario, UUID> {
    @EntityGraph(attributePaths = "roles")
    Optional<Usuario> findById(UUID id);

    @EntityGraph(attributePaths = "roles")
    Optional<Usuario> findByEmailNormalizado(String email);

    @EntityGraph(attributePaths = "roles")
    List<Usuario> findAllByIdIn(Collection<UUID> ids);

    /** Bloqueo exclusivo ({@code FOR UPDATE}) para serializar promociones o cambios de credenciales. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from Usuario u where u.id = :id")
    Optional<Usuario> bloquear(UUID id);

    @Query("select count(u) > 0 from Usuario u join u.roles r where r = 'ADMIN'")
    boolean existeAdministrador();

    @Query("select count(u) from Usuario u")
    long contarTodos();

    @Query("select count(distinct u.id) from Usuario u join u.roles r where u.estado = 'ACTIVO' and r = 'DOCENTE'")
    long contarDocentesVigentes();

    /** Pagina usuarios en SQL sin fetch join de {@code roles} para evitar paginación en memoria ({@code HHH90003004}); los roles se cargan en lote con {@link #buscarRolesPorUsuarioIds}. */
    @Query("""
            select u from Usuario u
            where (:estado = '' or u.estado = :estado)
              and (:rol = '' or :rol member of u.roles)
              and (
                :q = ''
                or lower(u.nombre) like lower(concat('%', :q, '%'))
                or lower(u.emailNormalizado) like lower(concat('%', :q, '%'))
              )
            """)
    Page<Usuario> buscarAdmin(
            @Param("q") String q,
            @Param("rol") String rol,
            @Param("estado") String estado,
            Pageable pageable);

    @Query("select u.id, r from Usuario u join u.roles r where u.id in :ids")
    List<Object[]> buscarRolesPorUsuarioIds(@Param("ids") Collection<UUID> ids);

    /** Inserción idempotente {@code ON CONFLICT DO NOTHING} para evitar filtrar datos personales ante registros concurrentes. */
    @Modifying
    @Query(value = """
        insert into usuario (id, email_normalizado, nombre, password_hash, estado)
        values (:id, :email, :nombre, :hash, 'ACTIVO')
        on conflict (email_normalizado) do nothing
        """, nativeQuery = true)
    int insertarSiDisponible(UUID id, String email, String nombre, String hash);
}
