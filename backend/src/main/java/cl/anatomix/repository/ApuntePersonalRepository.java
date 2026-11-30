package cl.anatomix.repository;

import cl.anatomix.entity.ApuntePersonal;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ApuntePersonalRepository extends JpaRepository<ApuntePersonal, UUID> {

    @Query("select a from ApuntePersonal a where a.estudianteUsuarioId = :usuarioId and a.eliminadoEn is null "
            + "and (:sinCategoria = false or a.categoriaAnatomica is null) "
            + "and (:categoria = '' or a.categoriaAnatomica = :categoria) "
            + "and (:q = '' or lower(a.titulo) like lower(concat('%', :q, '%')) "
            + "or lower(a.contenido) like lower(concat('%', :q, '%')) "
            + "or (a.categoriaAnatomica is not null and lower(a.categoriaAnatomica) like lower(concat('%', :q, '%'))))")
    Page<ApuntePersonal> buscarActivos(
            @Param("usuarioId") UUID usuarioId,
            @Param("q") String q,
            @Param("sinCategoria") boolean sinCategoria,
            @Param("categoria") String categoria,
            Pageable pageable);

    @Query("select a from ApuntePersonal a where a.estudianteUsuarioId = :usuarioId and a.eliminadoEn is not null "
            + "and (:q = '' or lower(a.titulo) like lower(concat('%', :q, '%')) "
            + "or lower(a.contenido) like lower(concat('%', :q, '%')))")
    Page<ApuntePersonal> buscarEliminados(
            @Param("usuarioId") UUID usuarioId,
            @Param("q") String q,
            Pageable pageable);

    long countByEstudianteUsuarioIdAndEliminadoEnIsNotNull(UUID usuarioId);
}
