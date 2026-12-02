package cl.anatomix.controller;

import cl.anatomix.service.ModeloOjoService;
import java.io.IOException;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Controlador REST del módulo de exploración 3D que sirve de forma protegida el manifiesto y el
 * archivo GLB del modelo anatómico del ojo humano.
 *
 * <p>Ambas rutas bajo {@code /api/modelos/ojo} exigen autenticación en {@code SeguridadHttp} y
 * responden con {@code Cache-Control: no-store} para evitar distribución anónima fuera de la
 * sesión, delegando la resolución del recurso privado en {@link ModeloOjoService}.
 */
@RestController
@RequestMapping("/api/modelos/ojo")
public class ModeloOjoController {
    private final ModeloOjoService modelo;

    public ModeloOjoController(ModeloOjoService modelo) { this.modelo = modelo; }

    /**
     * Devuelve el manifiesto JSON con el inventario de estructuras anatómicas y sus claves de malla estables.
     *
     * @return respuesta HTTP 200 sin caché con el archivo de manifiesto del modelo ocular.
     * @throws IOException si ocurre un error al resolver el recurso configurado.
     */
    @GetMapping(value = "/manifest", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Resource> manifest() throws IOException {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(modelo.manifest());
    }

    /**
     * Entrega el archivo binario {@code model/gltf-binary} del modelo anatómico ocular configurado.
     *
     * @return respuesta HTTP 200 sin caché con el flujo binario GLB y su longitud exacta.
     * @throws IOException si falla la lectura de longitud o acceso al archivo GLB.
     */
    @GetMapping(value = "/archivo", produces = "model/gltf-binary")
    public ResponseEntity<Resource> archivo() throws IOException {
        Resource archivo = modelo.archivo();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType("model/gltf-binary"))
                .contentLength(archivo.contentLength()).body(archivo);
    }
}
