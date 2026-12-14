package cl.anatomix.controller;

import cl.anatomix.service.ModeloOjoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.io.IOException;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Controlador REST que sirve de forma autenticada y sin caché el manifiesto y archivo GLB del modelo anatómico ocular. */
@Tag(name = "Modelo 3D")
@RestController
@RequestMapping("/api/modelos/ojo")
public class ModeloOjoController {
    private final ModeloOjoService modelo;

    public ModeloOjoController(ModeloOjoService modelo) { this.modelo = modelo; }

    @Operation(summary = "Obtener manifiesto JSON del modelo anatómico del ojo",
            description = "Requiere sesión autenticada. Entrega el manifiesto privado con Cache-Control: no-store sin admitir rutas enviadas por cliente.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Manifiesto JSON con metadatos, versión y meshKeys del modelo ocular",
                    content = @Content(mediaType = MediaType.APPLICATION_JSON_VALUE,
                            schema = @Schema(type = "object", description = "Manifiesto JSON versionado del modelo Eye V1"))),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "404", description = "Manifiesto no disponible en el directorio configurado"),
            @ApiResponse(responseCode = "500", description = "Error interno inesperado al leer el manifiesto configurado")
    })
    @GetMapping(value = "/manifest", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Resource> manifest() throws IOException {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(modelo.manifest());
    }

    @Operation(summary = "Descargar archivo binario GLB del modelo anatómico del ojo",
            description = "Requiere sesión autenticada. Entrega el recurso protegido model/gltf-binary fuera de public/ con Cache-Control: no-store.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Flujo binario del modelo anatómico en formato GLB",
                    content = @Content(mediaType = "model/gltf-binary",
                            schema = @Schema(type = "string", format = "binary"))),
            @ApiResponse(responseCode = "401", description = "Sin sesión activa"),
            @ApiResponse(responseCode = "404", description = "Archivo GLB no disponible en el directorio configurado"),
            @ApiResponse(responseCode = "500", description = "Error interno inesperado al leer el archivo GLB")
    })
    @GetMapping(value = "/archivo", produces = "model/gltf-binary")
    public ResponseEntity<Resource> archivo() throws IOException {
        Resource archivo = modelo.archivo();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.parseMediaType("model/gltf-binary"))
                .contentLength(archivo.contentLength()).body(archivo);
    }
}
