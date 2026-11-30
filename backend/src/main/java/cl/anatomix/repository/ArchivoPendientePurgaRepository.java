package cl.anatomix.repository;

import cl.anatomix.entity.ArchivoPendientePurga;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** Cola persistente de archivos privados exclusivos pendientes de borrado físico post-commit. */
public interface ArchivoPendientePurgaRepository extends JpaRepository<ArchivoPendientePurga, UUID> {

    @Query("select a.id from ArchivoPendientePurga a "
            + "where a.estado = 'PENDIENTE' and a.proximoReintentoEn <= :ahora "
            + "order by a.proximoReintentoEn asc, a.id asc")
    List<UUID> findIdsPendientesParaReintento(@Param("ahora") Instant ahora, Pageable pageable);
}
