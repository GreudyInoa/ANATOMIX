package cl.anatomix.repository;

import cl.anatomix.entity.VideoEducativo;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VideoEducativoRepository extends JpaRepository<VideoEducativo, UUID> {
    @Query("""
            select v from VideoEducativo v
            where v.estado <> 'ELIMINADA'
              and (:estado = '' or v.estado = :estado)
              and (:unidadId is null or v.unidadId = :unidadId)
              and (:estructuraId is null or v.estructuraId = :estructuraId)
              and (
                :q = ''
                or lower(v.titulo) like lower(concat('%', :q, '%'))
                or lower(v.descripcion) like lower(concat('%', :q, '%'))
                or lower(v.fuente) like lower(concat('%', :q, '%'))
              )
            """)
    Page<VideoEducativo> buscarAdmin(
            @Param("q") String q,
            @Param("estado") String estado,
            @Param("unidadId") UUID unidadId,
            @Param("estructuraId") UUID estructuraId,
            Pageable pageable);

    @Query("""
            select v from VideoEducativo v
            where v.estado = 'PUBLICADA'
              and (:unidadId is null or v.unidadId = :unidadId)
              and (:estructuraId is null or v.estructuraId = :estructuraId)
            order by v.actualizadoEn desc, v.titulo asc
            """)
    List<VideoEducativo> listarPublicados(
            @Param("unidadId") UUID unidadId,
            @Param("estructuraId") UUID estructuraId);

    List<VideoEducativo> findByEstadoOrderByEliminadoEnDesc(String estado);

    long countByEstado(String estado);

    long countByEstadoNot(String estado);

    @Query("""
            select count(v) > 0 from VideoEducativo v
            where lower(trim(v.titulo)) = lower(trim(:titulo))
              and v.estado <> 'ELIMINADA'
              and v.id <> :excluirId
            """)
    boolean existeTituloActivo(@Param("titulo") String titulo, @Param("excluirId") UUID excluirId);

    @Query("select v.unidadId, count(v) from VideoEducativo v where v.estado = 'PUBLICADA' group by v.unidadId")
    List<Object[]> contarPublicadosPorUnidad();
}
