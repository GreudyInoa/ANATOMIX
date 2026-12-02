package cl.anatomix.repository;

import cl.anatomix.entity.RecursoEducativo;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

public interface RecursoEducativoRepository extends Repository<RecursoEducativo, UUID> {
    @Query("""
            select r from RecursoEducativo r
            where r.estado = 'ELIMINADA'
              and r.cursoId is null
              and (
                (
                  (:tipo = '' or :tipo = 'ACTIVIDAD_GENERAL')
                  and r.tipo = 'ACTIVIDAD'
                  and exists (
                    select 1 from Actividad a
                    where a.id = r.id and a.origen = 'ADMIN' and a.modo = 'PUBLICA'
                  )
                )
                or (
                  (:tipo = '' or :tipo = 'VIDEO_GENERAL')
                  and r.tipo = 'VIDEO_GENERAL'
                )
              )
              and (:q = '' or locate(lower(:q), lower(r.titulo)) > 0)
            """)
    Page<RecursoEducativo> buscarPapeleraAdmin(
            @Param("tipo") String tipo,
            @Param("q") String q,
            Pageable pageable);
}
