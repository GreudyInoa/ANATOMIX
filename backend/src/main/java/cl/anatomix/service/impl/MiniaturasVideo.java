package cl.anatomix.service.impl;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.concurrent.TimeUnit;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

/** Genera una sola miniatura privada por versión de archivo MP4. */
@Component
public class MiniaturasVideo {
    public Resource obtener(Path video) throws IOException {
        Path imagen = imagenDe(video);
        Path fallo = video.resolveSibling(video.getFileName() + ".sin-miniatura");
        if (Files.isSymbolicLink(imagen) || Files.isSymbolicLink(fallo)) throw new IOException("Miniatura no permitida.");
        if (!Files.exists(imagen) && !Files.exists(fallo)) generar(video, imagen, fallo);
        return Files.isRegularFile(imagen) ? new FileSystemResource(imagen) : null;
    }

    private synchronized void generar(Path video, Path imagen, Path fallo) throws IOException {
        if (Files.exists(imagen) || Files.exists(fallo)) return;
        Path temporal = Files.createTempFile(video.getParent(), "miniatura-", ".jpg");
        try {
            Process proceso = new ProcessBuilder("ffmpeg", "-v", "error", "-nostdin", "-y", "-i",
                    video.toString(), "-vf", "thumbnail,scale=320:-2", "-frames:v", "1", "-q:v", "5",
                    temporal.toString()).redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.DISCARD).start();
            boolean termino = proceso.waitFor(12, TimeUnit.SECONDS);
            if (!termino) proceso.destroyForcibly();
            if (termino && proceso.exitValue() == 0 && Files.size(temporal) > 0) {
                Files.move(temporal, imagen, StandardCopyOption.REPLACE_EXISTING);
            } else Files.createFile(fallo);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            Files.createFile(fallo);
        } catch (IOException ex) {
            Files.createFile(fallo);
        } finally {
            Files.deleteIfExists(temporal);
        }
    }

    public static Path imagenDe(Path video) {
        return video.resolveSibling(video.getFileName().toString().replaceFirst("\\.mp4$", ".jpg"));
    }
}
