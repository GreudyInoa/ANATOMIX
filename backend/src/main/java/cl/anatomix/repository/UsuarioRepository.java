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

/**
 * Repositorio JPA de identidades de usuario permanentes de ANATOMIX.
 *
 * <p>Combina precarga por {@link EntityGraph} en búsquedas puntuales, bloqueo pesimista
 * ({@link LockModeType#PESSIMISTIC_WRITE}) en cambios sensibles de roles o credenciales, inserción
 * idempotente {@code ON CONFLICT DO NOTHING} y separación entre paginación SQL y precarga por lotes
 * de roles para prevenir paginación en memoria ({@code HHH90003004}).
 */
public interface UsuarioRepository extends Repository<Usuario, UUID> {
    @EntityGraph(attributePaths = "roles")
    Optional<Usuario> findById(UUID id);

    @EntityGraph(attributePaths = "roles")
    Optional<Usuario> findByEmailNormalizado(String email);

    @EntityGraph(attributePaths = "roles")
    List<Usuario> findAllByIdIn(Collection<UUID> ids);

    /**
     * Obtiene la cuenta con bloqueo exclusivo de escritura para serializar promociones o cambios de clave.
     *
     * @param id identificador del usuario.
     * @return usuario bloqueado si existe.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from Usuario u where u.id = :id")
    Optional<Usuario> bloquear(UUID id);

    @Query("select count(u) > 0 from Usuario u join u.roles r where r = 'ADMIN'")
    boolean existeAdministrador();

    @Query("select count(u) from Usuario u")
    long contarTodos();

    @Query("select count(distinct u.id) from Usuario u join u.roles r where u.estado = 'ACTIVO' and r = 'DOCENTE'")
    long contarDocentesVigentes();

    /**
     * Pagina usuarios directamente en PostgreSQL filtrando por texto, rol y estado sin cargar la
     * colección {@code roles} con fetch join para evitar el aviso Hibernate {@code HHH90003004}.
     *
     * <p>Los roles de la página resultante se precargan en bloque mediante {@link #buscarRolesPorUsuarioIds}.
     *
     * @param q término de búsqueda sobre nombre o correo normalizado.
     * @param rol rol exacto opcional o cadena vacía.
     * @param estado estado exacto opcional o cadena vacía.
     * @param pageable configuración de paginación y ordenamiento SQL.
     * @return página de usuarios coincidentes.
     */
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

    /**
     * Precarga en una sola consulta los pares {@code (usuarioId, rol)} para los usuarios de una página.
     *
     * @param ids identificadores de usuarios obtenidos en la consulta paginada.
     * @return filas {@code [UUID usuarioId, String rol]}.
     */
    @Query("select u.id, r from Usuario u join u.roles r where u.id in :ids")
    List<Object[]> buscarRolesPorUsuarioIds(@Param("ids") Collection<UUID> ids);

    /**
     * Inserta la cuenta únicamente si el correo normalizado no existe, evitando excepciones SQL que
     * expongan datos personales ante registros concurrentes.
     *
     * @param id identificador generado para el nuevo usuario.
     * @param email correo electrónico normalizado.
     * @param nombre nombre visible de la persona usuaria.
     * @param hash contraseña codificada con BCrypt.
     * @return {@code 1} si la fila fue insertada o {@code 0} si el correo ya existía.
     */
    @Modifying
    @Query(value = """
        insert into usuario (id, email_normalizado, nombre, password_hash, estado)
        values (:id, :email, :nombre, :hash, 'ACTIVO')
        on conflict (email_normalizado) do nothing
        """, nativeQuery = true)
    int insertarSiDisponible(UUID id, String email, String nombre, String hash);
}
