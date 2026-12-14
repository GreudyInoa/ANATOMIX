package cl.anatomix.repository;

import cl.anatomix.entity.RecursoEducativo;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

/** Repositorio polimórfico de solo lectura sobre {@link RecursoEducativo} ({@code JOINED}) para paginar la papelera administrativa directamente en PostgreSQL. */
public interface RecursoEducativoRepository extends Repository<RecursoEducativo, UUID> {
    String FILTRO_PAPELERA_ADMIN = """
            from RecursoEducativo r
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
            """;

    @Query("select r " + FILTRO_PAPELERA_ADMIN)
    Page<RecursoEducativo> buscarPapeleraAdmin(
            @Param("tipo") String tipo,
            @Param("q") String q,
            Pageable pageable);

    @Query(value = "select r " + FILTRO_PAPELERA_ADMIN
            + " order by case when r.tipo = 'VIDEO_GENERAL' and r.eliminadoEn is not null then 0 else 1 end, "
            + "r.eliminadoEn asc, r.id asc",
            countQuery = "select count(r) " + FILTRO_PAPELERA_ADMIN)
    Page<RecursoEducativo> buscarPapeleraAdminProximosAVencer(
            @Param("tipo") String tipo,
            @Param("q") String q,
            Pageable pageable);
}
