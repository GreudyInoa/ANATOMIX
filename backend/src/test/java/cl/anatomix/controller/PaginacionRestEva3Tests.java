package cl.anatomix.controller;

import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Pruebas unitarias para {@link PaginacionRest}, verificando lista blanca de campos, desempates
 * deterministas, {@code nullsLast} y rechazo HTTP 400 ante criterios no permitidos.
 */
class PaginacionRestEva3Tests {

    @Test
    void construyePaginacionConListaBlancaDesempateNullsLastYAlias() {
        PageRequest conDesempate = PaginacionRest.crear(
                1, 20, "eliminadoEn,desc", Set.of("eliminadoEn", "titulo"), true, true);
        assertThat(conDesempate.getPageNumber()).isEqualTo(1);
        assertThat(conDesempate.getPageSize()).isEqualTo(20);
        Sort.Order primero = conDesempate.getSort().getOrderFor("eliminadoEn");
        assertThat(primero).isNotNull();
        assertThat(primero.getDirection()).isEqualTo(Sort.Direction.DESC);
        assertThat(primero.getNullHandling()).isEqualTo(Sort.NullHandling.NULLS_LAST);
        assertThat(conDesempate.getSort().getOrderFor("id")).isNotNull();

        PageRequest conAlias = PaginacionRest.crearConAlias(
                0, 10, "titulo,asc", Map.of("titulo", "actividad.titulo"), Sort.Order.asc("id"));
        assertThat(conAlias.getSort().getOrderFor("actividad.titulo")).isNotNull();
        assertThat(conAlias.getSort().getOrderFor("id")).isNotNull();
    }

    @Test
    void rechazaCamposODireccionesFueraDeListaBlanca() {
        assertThatThrownBy(() -> PaginacionRest.crear(0, 10, "passwordHash,asc", Set.of("titulo"), true))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThatThrownBy(() -> PaginacionRest.crear(0, 10, "titulo,sideways", Set.of("titulo"), true))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThatThrownBy(() -> PaginacionRest.crear(0, 10, null, Set.of("titulo"), true))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }
}
