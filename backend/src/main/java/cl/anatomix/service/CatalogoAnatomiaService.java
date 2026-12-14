package cl.anatomix.service;

import cl.anatomix.dto.CatalogoAnatomiaOut;
import java.util.UUID;

/**
 * Contrato de servicio del módulo docente para consultar el catálogo anatómico utilizable en
 * cursos y actividades.
 */
public interface CatalogoAnatomiaService {

    /**
     * Obtiene las unidades disponibles junto con sus modelos utilizables ({@code DISPONIBLE} o
     * {@code EN_REVISION}) y estructuras ordenadas.
     *
     * @throws org.springframework.web.server.ResponseStatusException 403 si el actor no posee cuenta activa con rol {@code DOCENTE}.
     */
    CatalogoAnatomiaOut catalogo(UUID actor);
}
