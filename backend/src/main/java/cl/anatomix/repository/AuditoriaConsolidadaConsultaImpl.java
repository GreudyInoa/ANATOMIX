package cl.anatomix.repository;

import cl.anatomix.entity.AuditoriaConsolidada;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Order;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

/**
 * Implementación JPA {@link CriteriaBuilder} de {@link AuditoriaConsolidadaConsulta}.
 *
 * <p>Construye los predicados dinámicos, ordenamiento y conteo total en dos consultas tipadas
 * ejecutadas con {@code LIMIT/OFFSET} real sobre {@code v_auditoria_consolidada}.
 */
public class AuditoriaConsolidadaConsultaImpl implements AuditoriaConsolidadaConsulta {
    @PersistenceContext
    private EntityManager em;

    /** {@inheritDoc} */
    @Override
    public Page<AuditoriaConsolidada> buscar(
            String texto,
            String accion,
            String recursoTipo,
            UUID actorId,
            Instant desde,
            Instant hasta,
            Pageable pageable) {
        CriteriaBuilder cb = em.getCriteriaBuilder();

        CriteriaQuery<AuditoriaConsolidada> consulta = cb.createQuery(AuditoriaConsolidada.class);
        Root<AuditoriaConsolidada> root = consulta.from(AuditoriaConsolidada.class);
        consulta.where(predicados(cb, root, texto, accion, recursoTipo, actorId, desde, hasta));
        consulta.orderBy(ordenes(cb, root, pageable.getSort()));

        TypedQuery<AuditoriaConsolidada> query = em.createQuery(consulta);
        query.setFirstResult((int) pageable.getOffset());
        query.setMaxResults(pageable.getPageSize());
        List<AuditoriaConsolidada> contenido = query.getResultList();

        CriteriaQuery<Long> conteo = cb.createQuery(Long.class);
        Root<AuditoriaConsolidada> rootConteo = conteo.from(AuditoriaConsolidada.class);
        conteo.select(cb.count(rootConteo));
        conteo.where(predicados(cb, rootConteo, texto, accion, recursoTipo, actorId, desde, hasta));
        long total = em.createQuery(conteo).getSingleResult();

        return new PageImpl<>(contenido, pageable, total);
    }

    private Predicate[] predicados(
            CriteriaBuilder cb,
            Root<AuditoriaConsolidada> root,
            String texto,
            String accion,
            String recursoTipo,
            UUID actorId,
            Instant desde,
            Instant hasta) {
        List<Predicate> lista = new ArrayList<>();
        Predicate cursoPrivado = cb.equal(root.get("recursoTipo"), "PAPELERA_CURSO");
        Predicate mantenimientoAutomatico = cb.and(
                cb.equal(root.get("actorSistema"), "SCHEDULER_D18"),
                root.get("accion").in("PURGADO_D18", "ERROR_PURGA_D18"));
        lista.add(cb.or(cb.not(cursoPrivado), mantenimientoAutomatico));
        if (accion != null && !accion.isEmpty()) {
            lista.add(cb.equal(root.get("accion"), accion));
        }
        if (recursoTipo != null && !recursoTipo.isEmpty()) {
            lista.add(cb.equal(root.get("recursoTipo"), recursoTipo));
        }
        if (actorId != null) {
            lista.add(cb.equal(root.get("actorId"), actorId));
        }
        if (desde != null) {
            lista.add(cb.greaterThanOrEqualTo(root.get("ocurridoEn"), desde));
        }
        if (hasta != null) {
            lista.add(cb.lessThanOrEqualTo(root.get("ocurridoEn"), hasta));
        }
        if (texto != null && !texto.isEmpty()) {
            lista.add(cb.and(cb.not(cursoPrivado), cb.or(
                    contieneCampo(cb, root.get("actorNombre"), texto),
                    contieneCampo(cb, root.get("actorSistema"), texto),
                    contieneCampo(cb, root.get("accion"), texto),
                    contieneCampo(cb, root.get("recursoTipo"), texto),
                    contieneCampo(cb, root.get("recursoNombre"), texto),
                    contieneCampo(cb, root.get("observacion"), texto))));
        }
        return lista.toArray(new Predicate[0]);
    }

    private Predicate contieneCampo(CriteriaBuilder cb, Path<String> campo, String texto) {
        return cb.and(
                cb.isNotNull(campo),
                cb.greaterThan(cb.locate(cb.lower(campo), texto), 0));
    }

    private List<Order> ordenes(CriteriaBuilder cb, Root<AuditoriaConsolidada> root, Sort sort) {
        List<Order> resultado = new ArrayList<>();
        for (Sort.Order orden : sort) {
            Path<Object> ruta = root.get(orden.getProperty());
            resultado.add(orden.isAscending() ? cb.asc(ruta) : cb.desc(ruta));
        }
        return resultado;
    }
}
