package cl.anatomix.config;

import java.nio.file.Path;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Configuración centralizada de almacenamiento privado, formatos permitidos y límites para
 * materiales de cursos. Permite ajustar ruta raíz y límites mediante propiedades o variables de entorno.
 */
@Component
@ConfigurationProperties(prefix = "anatomix.materiales")
public class MaterialesCursoProperties {
    /** Ruta raíz local privada (por defecto en directorio runtime ignorado por Git). */
    private String directorio = "./uploads/materiales-cursos";

    /** Tamaño máximo por archivo en bytes (por defecto 10 MiB = 10 485 760 bytes). */
    private long maxBytes = 10L * 1024L * 1024L;

    /** Límite máximo de píxeles en imágenes PNG/JPEG para prevenir bombas de descompresión. */
    private long maxPixelesImagen = 16_000_000L;

    /** Extensiones declaradas admitidas (centralizadas y configurables). */
    private List<String> extensionesPermitidas = List.of("pdf", "png", "jpg", "jpeg");

    public String getDirectorio() { return directorio; }
    public void setDirectorio(String directorio) { this.directorio = directorio; }

    public long getMaxBytes() { return maxBytes; }
    public void setMaxBytes(long maxBytes) { this.maxBytes = maxBytes; }

    public long getMaxPixelesImagen() { return maxPixelesImagen; }
    public void setMaxPixelesImagen(long maxPixelesImagen) { this.maxPixelesImagen = maxPixelesImagen; }

    public List<String> getExtensionesPermitidas() { return extensionesPermitidas; }
    public void setExtensionesPermitidas(List<String> extensionesPermitidas) {
        if (extensionesPermitidas != null && !extensionesPermitidas.isEmpty()) {
            this.extensionesPermitidas = extensionesPermitidas;
        }
    }

    public Path raizNormalizada() {
        return Path.of(directorio).toAbsolutePath().normalize();
    }

    public Set<String> extensionesNormalizadas() {
        return extensionesPermitidas.stream()
                .filter(e -> e != null && !e.isBlank())
                .map(e -> e.trim().toLowerCase(Locale.ROOT))
                .collect(Collectors.toUnmodifiableSet());
    }
}
