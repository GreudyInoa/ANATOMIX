package cl.anatomix.dto;

import java.util.List;
import java.util.UUID;

/**
 * Catálogo anatómico habilitado para cursos. No contiene rutas ni hashes del activo.
 *
 * @param unidades lista de unidades anatómicas con sus modelos utilizables y estructuras.
 */
public record CatalogoAnatomiaOut(List<Unidad> unidades) {
    public record Unidad(UUID id, String nombre, String slug, List<Modelo> modelos) {}

    public record Modelo(UUID id, String versionActivo, String estado, String revision, String autor,
            String licencia, List<Estructura> estructuras) {}

    public record Estructura(UUID id, String meshKey, String nombre, int orden) {}
}
