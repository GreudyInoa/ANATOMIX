package cl.anatomix.repository;

import cl.anatomix.entity.VideoEducativo;
import java.util.List;
import java.time.Instant;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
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

    @Query("select v from VideoEducativo v where v.estado <> 'ELIMINADA' and (:estado = '' or v.estado = :estado) and v.modeloId = :modeloId and lower(v.titulo) like lower(concat('%', :q, '%'))")
    Page<VideoEducativo> buscarAdminPorModelo(@Param("q") String q, @Param("estado") String estado, @Param("modeloId") UUID modeloId, Pageable pageable);

    @Query("""
            select v from VideoEducativo v
            where v.estado = 'PUBLICADA'
              and (:unidadId is null or v.unidadId = :unidadId)
              and (:estructuraId is null or v.estructuraId = :estructuraId)
              and (:soloGenerales = false or v.estructuraId is null)
              and (:modeloId is null or v.modeloId = :modeloId)
              and (
                :meshKey = ''
                or exists (
                  select 1 from EstructuraAnatomica e
                  where e.id = v.estructuraId and lower(e.meshKey) = lower(:meshKey)
                )
              )
              and (
                :q = ''
                or locate(lower(:q), lower(v.titulo)) > 0
                or locate(lower(:q), lower(v.descripcion)) > 0
                or locate(lower(:q), lower(v.fuente)) > 0
              )
            """)
    Page<VideoEducativo> listarPublicados(
            @Param("unidadId") UUID unidadId,
            @Param("modeloId") UUID modeloId,
            @Param("estructuraId") UUID estructuraId,
            @Param("meshKey") String meshKey,
            @Param("soloGenerales") boolean soloGenerales,
            @Param("q") String q,
            Pageable pageable);

    long countByEstado(String estado);

    long countByEstadoNot(String estado);

    long countByRutaPrivadaAndIdNot(String rutaPrivada, UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<VideoEducativo> findTop30ByEstadoAndEliminadoEnBeforeOrderByEliminadoEnAsc(String estado, Instant corte);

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
