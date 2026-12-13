package cl.anatomix.repository;

import cl.anatomix.entity.RecursoEducativo;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

/**
 * Repositorio polimórfico de solo lectura sobre la raíz {@link RecursoEducativo} de la herencia
 * JPA {@code JOINED}.
 *
 * <p>Permite paginar directamente en PostgreSQL la papelera administrativa heterogénea
 * (actividades generales administrativas y videos generales) sin cargar tablas completas en memoria.
 */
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

    /**
     * Busca paginadamente recursos administrativos generales en estado {@code ELIMINADA} y sin
     * pertenencia a curso ({@code cursoId IS NULL}).
     *
     * @param tipo filtro opcional ({@code ACTIVIDAD_GENERAL}, {@code VIDEO_GENERAL} o cadena vacía para ambos).
     * @param q término opcional de búsqueda insensible a mayúsculas sobre el título.
     * @param pageable configuración de página, tamaño y ordenamiento SQL.
     * @return página polimórfica de instancias {@link RecursoEducativo} eliminadas lógicamente.
     */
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
