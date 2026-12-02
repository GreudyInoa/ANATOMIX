package cl.anatomix.service.impl;

import cl.anatomix.service.ModeloOjoService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación de sistema de archivos de {@link ModeloOjoService}.
 *
 * <p>Resuelve exclusivamente rutas configuradas por el operador bajo el directorio base del modelo
 * ocular verificando contención de ruta ({@code Path.startsWith}) y presencia de autenticación
 * activa en {@link SecurityContextHolder}; ninguna petición externa aporta rutas de disco.
 */
@Service
public class ModeloOjoServiceImpl implements ModeloOjoService {
    private static final String RUTA_POR_DEFECTO = "../assets/models/eye-v1";

    private final Path directorio;
    private final String archivoRespaldo;
    private final ObjectMapper mapper;

    public ModeloOjoServiceImpl(
            @Value("${anatomix.modelo.ojo.directorio:../assets/models/eye-v1}") String ruta,
            @Value("${anatomix.modelo.ojo.archivo:exports/anatomix-eye-v1-review2.glb}") String archivoRespaldo,
            ObjectMapper mapper) {
        this.directorio = resolverDirectorio(ruta);
        this.archivoRespaldo = archivoRespaldo;
        this.mapper = mapper;
    }

    private static Path resolverDirectorio(String ruta) {
        Path configurada = Path.of(ruta).toAbsolutePath().normalize();
        if (Files.isRegularFile(configurada.resolve("manifest.json"))) {
            return configurada;
        }
        if (RUTA_POR_DEFECTO.equals(ruta)) {
            Path desdeRaiz = Path.of("assets/models/eye-v1").toAbsolutePath().normalize();
            if (Files.isRegularFile(desdeRaiz.resolve("manifest.json"))) {
                return desdeRaiz;
            }
        }
        return configurada;
    }

    /** {@inheritDoc} */
    public Resource manifest() throws IOException { return recurso("manifest.json"); }

    /**
     * {@inheritDoc}
     *
     * <p>Lee la ruta {@code glb.high.file} del manifiesto si es accesible o recurre al archivo de respaldo configurado.
     */
    public Resource archivo() throws IOException {
        validarSesion();
        String objetivo = resolverArchivoDesdeManifest();
        return recursoAutenticado(objetivo);
    }

    private String resolverArchivoDesdeManifest() {
        Path manifestPath = directorio.resolve("manifest.json").normalize();
        if (manifestPath.startsWith(directorio) && Files.isRegularFile(manifestPath) && Files.isReadable(manifestPath)) {
            try {
                JsonNode root = mapper.readTree(manifestPath.toFile());
                JsonNode fileNode = root.path("glb").path("high").path("file");
                if (fileNode.isTextual() && !fileNode.asText().isBlank()) {
                    return fileNode.asText();
                }
            } catch (IOException ignored) {
            }
        }
        return archivoRespaldo;
    }

    private Resource recurso(String nombre) throws IOException {
        validarSesion();
        return recursoAutenticado(nombre);
    }

    private void validarSesion() {
        var acceso = SecurityContextHolder.getContext().getAuthentication();
        if (acceso == null || !acceso.isAuthenticated() || "anonymousUser".equals(acceso.getPrincipal())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Se requiere una sesión válida.");
        }
    }

    private Resource recursoAutenticado(String nombre) {
        Path archivo = directorio.resolve(nombre).normalize();
        if (!archivo.startsWith(directorio) || !Files.isRegularFile(archivo) || !Files.isReadable(archivo)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Modelo en revisión no disponible.");
        }
        return new FileSystemResource(archivo);
    }
}
