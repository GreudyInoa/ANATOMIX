package cl.anatomix.controller;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * Construcción y validación centralizada de {@link PageRequest} con lista blanca de campos de
 * ordenamiento para los controladores REST.
 */
final class PaginacionRest {
    private static final Set<String> DIRECCIONES = Set.of("asc", "desc");

    private PaginacionRest() {}

    static PageRequest crear(int page, int size, String sort, Set<String> permitidos, boolean desempatarPorId) {
        return crear(page, size, sort, permitidos, false, desempatarPorId);
    }

    static PageRequest crear(
            int page,
            int size,
            String sort,
            Set<String> permitidos,
            boolean nullsLastEliminadoEn,
            boolean desempatarPorId) {
        String[] partes = separarYValidar(sort);
        if (!permitidos.contains(partes[0])) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        }
        Sort.Order principal = new Sort.Order(Sort.Direction.fromString(partes[1]), partes[0]);
        if (nullsLastEliminadoEn && "eliminadoEn".equals(partes[0])) {
            principal = principal.nullsLast();
        }
        return desempatarPorId
                ? PageRequest.of(page, size, Sort.by(principal, Sort.Order.asc("id")))
                : PageRequest.of(page, size, Sort.by(principal));
    }

    static PageRequest crearConAlias(
            int page,
            int size,
            String sort,
            Map<String, String> aliasPermitidos,
            Sort.Order... desempates) {
        String[] partes = separarYValidar(sort);
        String campo = aliasPermitidos.get(partes[0]);
        if (campo == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        }
        List<Sort.Order> ordenes = new ArrayList<>(1 + desempates.length);
        ordenes.add(new Sort.Order(Sort.Direction.fromString(partes[1]), campo));
        ordenes.addAll(List.of(desempates));
        return PageRequest.of(page, size, Sort.by(ordenes));
    }

    private static String[] separarYValidar(String sort) {
        if (sort == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        }
        String[] partes = sort.split(",", -1);
        if (partes.length != 2 || !DIRECCIONES.contains(partes[1])) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Orden no admitido.");
        }
        return partes;
    }
}
