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

/** Vista previa protegida del modelo ocular en revisión. */
@RestController
@RequestMapping("/api/modelos/ojo")
public class ModeloOjoController {
    private final ModeloOjoService modelo;

    public ModeloOjoController(ModeloOjoService modelo) { this.modelo = modelo; }

    /** Devuelve el inventario de estructuras y sus meshKeys estables. */
    @GetMapping(value = "/manifest", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Resource> manifest() throws IOException {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(modelo.manifest());
    }

    /** Entrega exclusivamente el GLB configurado para la vista previa. */
    @GetMapping(value = "/archivo", produces = "model/gltf-binary")
    public ResponseEntity<Resource> archivo() throws IOException {
        Resource archivo = modelo.archivo();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType("model/gltf-binary"))
                .contentLength(archivo.contentLength()).body(archivo);
    }
}
