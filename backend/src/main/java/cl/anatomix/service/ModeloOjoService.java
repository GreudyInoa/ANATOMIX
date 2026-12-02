package cl.anatomix.service;

import java.io.IOException;
import org.springframework.core.io.Resource;

/**
 * Contrato de servicio del módulo de exploración 3D para entregar de forma autenticada los
 * archivos privados del modelo anatómico ocular configurado fuera de {@code frontend/public/}.
 */
public interface ModeloOjoService {

    /**
     * Resuelve el archivo {@code manifest.json} del modelo ocular para una sesión autenticada.
     *
     * @return recurso legible de sistema de archivos correspondiente al manifiesto.
     * @throws IOException si ocurre un error de entrada/salida al resolver el recurso.
     * @throws org.springframework.web.server.ResponseStatusException 401 si no existe sesión autenticada; 404 si el manifiesto no está disponible o queda fuera del directorio autorizado.
     */
    Resource manifest() throws IOException;

    /**
     * Resuelve el archivo binario GLB configurado (priorizando la ruta declarada en el manifiesto
     * con respaldo en la propiedad configurada) para una sesión autenticada.
     *
     * @return recurso legible de sistema de archivos correspondiente al binario GLB.
     * @throws IOException si ocurre un error de entrada/salida al resolver el recurso.
     * @throws org.springframework.web.server.ResponseStatusException 401 si no existe sesión autenticada; 404 si el archivo GLB no existe, no es legible o escapa del directorio base.
     */
    Resource archivo() throws IOException;
}
