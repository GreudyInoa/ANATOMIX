package cl.anatomix.service.impl;

import cl.anatomix.config.MaterialesCursoProperties;
import cl.anatomix.service.AlmacenamientoMaterialesService;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.DirectoryNotEmptyException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación en sistema de archivos local de {@link AlmacenamientoMaterialesService}.
 *
 * <p>Genera claves opacas {@code <cursoId>/<uuid>.bin}, rechaza bytes nulos, separadores invertidos,
 * referencias {@code ..} y enlaces simbólicos, valida contención contra la raíz canónica
 * ({@code toRealPath}) y persiste mediante archivo temporal + movimiento atómico cuando el sistema
 * de archivos lo soporta.
 */
@Service
public class AlmacenamientoMaterialesServiceImpl implements AlmacenamientoMaterialesService {
    private static final Logger LOG = LoggerFactory.getLogger(AlmacenamientoMaterialesServiceImpl.class);
    private final Path raiz;

    public AlmacenamientoMaterialesServiceImpl(MaterialesCursoProperties propiedades) {
        this.raiz = propiedades.raizNormalizada();
    }

    /**
     * {@inheritDoc}
     *
     * <p>Escribe en un archivo temporal dentro de la carpeta del curso e intenta
     * {@link StandardCopyOption#ATOMIC_MOVE} con respaldo a movimiento estándar.
     */
    @Override
    public String guardar(UUID cursoId, byte[] contenido) {
        String clave = cursoId.toString() + "/" + UUID.randomUUID() + ".bin";
        Path destino = resolverSeguro(clave);
        Path temporal = null;
        try {
            Path carpeta = destino.getParent();
            if (carpeta == null || !carpeta.startsWith(raiz)) {
                throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "No se pudo preparar el almacenamiento privado.");
            }
            Files.createDirectories(carpeta);
            temporal = Files.createTempFile(carpeta, "upload-", ".tmp");
            Files.write(temporal, contenido);
            try {
                Files.move(temporal, destino, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            } catch (AtomicMoveNotSupportedException ex) {
                Files.move(temporal, destino, StandardCopyOption.REPLACE_EXISTING);
            }
            return clave;
        } catch (IOException ex) {
            if (temporal != null) {
                try {
                    Files.deleteIfExists(temporal);
                } catch (IOException ignored) {
                    LOG.warn("No se pudo limpiar archivo temporal de carga.");
                }
            }
            LOG.error("Fallo de escritura en almacenamiento privado de materiales: {}", ex.getClass().getSimpleName());
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "No se pudo almacenar el archivo.");
        }
    }

    @Override
    public String guardarVideo(UUID videoId, InputStream contenido) throws IOException {
        String clave = "videos/" + videoId + "/" + UUID.randomUUID() + ".mp4";
        Path destino = resolverSeguro(clave);
        if (Files.isSymbolicLink(raiz.resolve("videos")) || Files.isSymbolicLink(destino.getParent())) {
            throw new IOException("Directorio de almacenamiento no permitido.");
        }
        Files.createDirectories(destino.getParent());
        if (!destino.getParent().toRealPath().startsWith(raiz.toRealPath())) {
            throw new IOException("Ruta de almacenamiento fuera de la raíz.");
        }
        Path temporal = Files.createTempFile(destino.getParent(), "upload-", ".tmp");
        try {
            Files.copy(contenido, temporal, StandardCopyOption.REPLACE_EXISTING);
            try {
                Files.move(temporal, destino, StandardCopyOption.ATOMIC_MOVE);
            } catch (AtomicMoveNotSupportedException ex) {
                Files.move(temporal, destino);
            }
            return clave;
        } finally {
            Files.deleteIfExists(temporal);
        }
    }

    /** {@inheritDoc} */
    @Override
    public Resource cargar(String claveRelativa) {
        if (claveRelativa == null || claveRelativa.isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Archivo no disponible.");
        }
        Path archivo = resolverSeguro(claveRelativa);
        if (!Files.isRegularFile(archivo) || !Files.isReadable(archivo)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Archivo no disponible.");
        }
        try {
            if (!archivo.toRealPath().startsWith(raiz.toRealPath())) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Archivo no disponible.");
            }
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Archivo no disponible.");
        }
        return new FileSystemResource(archivo);
    }

    /** {@inheritDoc} */
    @Override
    public void eliminarSilencioso(String claveRelativa) {
        if (claveRelativa == null || claveRelativa.isBlank()) {
            return;
        }
        try {
            eliminarVerificado(claveRelativa);
        } catch (RuntimeException | IOException ex) {
            LOG.warn("No se pudo eliminar archivo privado en limpieza: {}", ex.getClass().getSimpleName());
        }
    }

    /** {@inheritDoc} */
    @Override
    public boolean eliminarVerificado(String claveRelativa) throws IOException {
        if (claveRelativa == null || claveRelativa.isBlank()) {
            return true;
        }
        Path archivo = resolverSeguro(claveRelativa);
        if (Files.isSymbolicLink(archivo)) {
            throw new IOException("Enlace simbólico no permitido en almacenamiento privado.");
        }
        if (Files.exists(raiz)) {
            Path raizReal = raiz.toRealPath();
            Path padre = archivo.getParent();
            if (padre != null && Files.exists(padre)) {
                Path padreReal = padre.toRealPath();
                if (!padreReal.startsWith(raizReal)) {
                    throw new IOException("Ruta resuelta fuera del almacenamiento autorizado.");
                }
            }
        }
        if (Files.isDirectory(archivo)) {
            throw new IOException("La clave apunta a un directorio en lugar de un archivo.");
        }
        boolean eliminado = Files.deleteIfExists(archivo);
        if (claveRelativa.startsWith("videos/") && claveRelativa.endsWith(".mp4")) {
            Path miniatura = archivo.resolveSibling(archivo.getFileName().toString().replaceFirst("\\.mp4$", ".jpg"));
            Path fallo = archivo.resolveSibling(archivo.getFileName() + ".sin-miniatura");
            if (Files.isSymbolicLink(miniatura) || Files.isSymbolicLink(fallo)) throw new IOException("Miniatura no permitida.");
            Files.deleteIfExists(miniatura);
            Files.deleteIfExists(fallo);
        }
        return eliminado;
    }

    /** {@inheritDoc} */
    @Override
    public void eliminarDirectorioCursoSiVacio(UUID cursoId) {
        if (cursoId == null) return;
        try {
            Path carpeta = resolverSeguro(cursoId.toString());
            if (!Files.isDirectory(carpeta) || Files.isSymbolicLink(carpeta)) {
                return;
            }
            if (Files.exists(raiz) && !carpeta.toRealPath().startsWith(raiz.toRealPath())) {
                return;
            }
            Files.deleteIfExists(carpeta);
        } catch (DirectoryNotEmptyException ignored) {
            // Quedan archivos pendientes o activos: se conserva el directorio hasta completar limpieza.
        } catch (RuntimeException | IOException ex) {
            LOG.warn("No se pudo limpiar directorio vacío de curso: {}", ex.getClass().getSimpleName());
        }
    }

    private Path resolverSeguro(String claveRelativa) {
        if (claveRelativa.indexOf('\0') >= 0 || claveRelativa.contains("..")
                || claveRelativa.contains("\\") || claveRelativa.startsWith("/")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Clave de almacenamiento inválida.");
        }
        Path resuelto = raiz.resolve(claveRelativa).normalize();
        if (!resuelto.startsWith(raiz) || resuelto.equals(raiz)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ruta de almacenamiento fuera de la raíz permitida.");
        }
        return resuelto;
    }
}
