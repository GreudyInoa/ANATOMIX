package cl.anatomix;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import static org.assertj.core.api.Assertions.assertThat;

/** Comprueba entrega fija del modelo y bloqueo de visitas anónimas por HTTP real. */
class ModeloOjoTests extends PruebasHttp {
    private static final Path CARPETA = crearCarpeta();

    private static Path crearCarpeta() {
        try {
            Path carpeta = Files.createTempDirectory("anatomix-modelo-prueba-");
            Files.createDirectories(carpeta.resolve("exports"));
            Files.writeString(carpeta.resolve("manifest.json"), "{\"organId\":\"ojo-prueba\",\"structures\":[]}");
            Files.write(carpeta.resolve("exports/anatomix-eye-v1-review2.glb"), new byte[] {'g','l','T','F'});
            return carpeta;
        } catch (IOException ex) {
            throw new IllegalStateException(ex);
        }
    }

    @DynamicPropertySource
    static void modeloLocal(DynamicPropertyRegistry propiedades) {
        propiedades.add("anatomix.modelo.ojo.directorio", CARPETA::toString);
    }

    @AfterAll
    static void limpiar() throws IOException {
        Files.deleteIfExists(CARPETA.resolve("exports/anatomix-eye-v1-review2.glb"));
        Files.deleteIfExists(CARPETA.resolve("manifest.json"));
        Files.deleteIfExists(CARPETA.resolve("exports"));
        Files.deleteIfExists(CARPETA);
    }

    @Test
    void protegeYEntregaSoloLosArchivosConfigurados() throws Exception {
        var visitante = navegador();
        visitante.problema(visitante.get("/api/modelos/ojo/manifest"), 401);
        visitante.problema(visitante.get("/api/modelos/ojo/archivo"), 401);
        visitante.problema(visitante.get("/api/modelos/ojo/archivo/otro"), 404);

        var cuenta = registrar();
        autenticar(cuenta);
        var manifest = cuenta.sesion().get("/api/modelos/ojo/manifest");
        assertThat(cuenta.sesion().json(manifest, 200).required("organId").asText()).isEqualTo("ojo-prueba");
        assertThat(manifest.headers().firstValue("Cache-Control").orElse("")).contains("no-store");

        var archivo = cuenta.sesion().get("/api/modelos/ojo/archivo");
        assertThat(archivo.statusCode()).isEqualTo(200);
        assertThat(archivo.body()).containsExactly('g','l','T','F');
        assertThat(archivo.headers().firstValue("Content-Type").orElse("")).contains("model/gltf-binary");

        Files.delete(CARPETA.resolve("exports/anatomix-eye-v1-review2.glb"));
        cuenta.sesion().problema(cuenta.sesion().get("/api/modelos/ojo/archivo"), 404);
    }
}
