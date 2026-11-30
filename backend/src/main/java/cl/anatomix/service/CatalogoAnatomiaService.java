package cl.anatomix.service;

import cl.anatomix.dto.CatalogoAnatomiaOut;
import java.util.UUID;

/** Catálogo de unidades, modelos y estructuras habilitados para el docente vigente. */
public interface CatalogoAnatomiaService {
    CatalogoAnatomiaOut catalogo(UUID actor);
}
