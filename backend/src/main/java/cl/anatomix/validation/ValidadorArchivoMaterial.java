package cl.anatomix.validation;

import cl.anatomix.config.MaterialesCursoProperties;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Iterator;
import java.util.Locale;
import java.util.Set;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.MemoryCacheImageInputStream;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/**
 * Valida archivos privados de materiales de curso en servidor:
 * tamaño acotado, nombre seguro sin rutas ni nombres reservados, extensión declarada,
 * MIME coherente y verificación real de cabecera mágica/estructura.
 */
public final class ValidadorArchivoMaterial {
    private static final byte[] FIRMA_PNG = new byte[] {
        (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A
    };
    private static final Set<String> NOMBRES_RESERVADOS = Set.of(
            "con", "prn", "aux", "nul",
            "com1", "com2", "com3", "com4", "com5", "com6", "com7", "com8", "com9",
            "lpt1", "lpt2", "lpt3", "lpt4", "lpt5", "lpt6", "lpt7", "lpt8", "lpt9");

    private ValidadorArchivoMaterial() {}

    /**
     * Resultado de un archivo de material validado en servidor listo para almacenamiento privado.
     *
     * @param nombreOriginal nombre seguro sin rutas ni nombres reservados del sistema.
     * @param mimeCanonico tipo MIME canónico derivado del contenido verificado.
     * @param tamanoBytes tamaño exacto leído en bytes.
     * @param sha256 huella criptográfica SHA-256 hexadecimal del contenido.
     * @param contenido bytes validados del archivo.
     */
    public record ArchivoValidado(String nombreOriginal, String mimeCanonico, long tamanoBytes,
            String sha256, byte[] contenido) {}

    /**
     * Valida en servidor un archivo multipart contra límites configurados, rechaza ejecutables o
     * scripts incrustados y comprueba la cabecera mágica y estructura real (PDF, PNG o JPEG).
     *
     * @param archivo archivo multipart recibido.
     * @param config propiedades de tamaño máximo, extensiones permitidas y resolución máxima.
     * @return descriptor del archivo validado junto con su hash SHA-256.
     * @throws ResponseStatusException 400 si falta archivo o nombre inválido; 413 si excede tamaño o resolución máxima; 415 si el formato, MIME o firma mágica no corresponden.
     */
    public static ArchivoValidado validar(MultipartFile archivo, MaterialesCursoProperties config) {
        if (archivo == null || archivo.isEmpty() || archivo.getSize() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Adjunta un archivo válido y no vacío.");
        }
        long maxBytes = config.getMaxBytes();
        if (archivo.getSize() > maxBytes) {
            throw demasiadoGrande(maxBytes);
        }

        String nombreSeguro = validarNombre(archivo.getOriginalFilename());
        String extension = extraerExtension(nombreSeguro);
        if (!config.extensionesNormalizadas().contains(extension)) {
            throw formatoNoPermitido();
        }
        validarMimeDeclarado(archivo.getContentType(), extension);

        byte[] contenido = leerAcotado(archivo, maxBytes);
        if (contenido.length == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El archivo está vacío.");
        }
        rechazarEjecutablesOScripts(contenido);

        String mimeCanonico = switch (extension) {
            case "pdf" -> validarPdf(contenido);
            case "png" -> validarImagen(contenido, "PNG", "image/png", config.getMaxPixelesImagen());
            case "jpg", "jpeg" -> validarImagen(contenido, "JPEG", "image/jpeg", config.getMaxPixelesImagen());
            default -> throw formatoNoPermitido();
        };

        return new ArchivoValidado(nombreSeguro, mimeCanonico, contenido.length, sha256(contenido), contenido);
    }

    private static String validarNombre(String original) {
        if (original == null || original.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El archivo debe tener un nombre válido.");
        }
        if (original.contains("/") || original.contains("\\") || original.contains("..")
                || original.indexOf('\0') >= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El nombre del archivo contiene caracteres no permitidos.");
        }
        String limpio = original.trim();
        if (limpio.isEmpty() || limpio.length() > 200 || limpio.startsWith(".") || limpio.endsWith(".")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El nombre del archivo no es válido.");
        }
        for (int i = 0; i < limpio.length(); i++) {
            char c = limpio.charAt(i);
            if (c < 0x20 || c == 0x7F || c == ':' || c == '*' || c == '?' || c == '"' || c == '<' || c == '>' || c == '|') {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El nombre del archivo contiene caracteres no permitidos.");
            }
        }
        int primerPunto = limpio.indexOf('.');
        String base = primerPunto > 0 ? limpio.substring(0, primerPunto).trim().toLowerCase(Locale.ROOT) : limpio.toLowerCase(Locale.ROOT);
        if (base.isEmpty() || NOMBRES_RESERVADOS.contains(base)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El nombre del archivo no es válido.");
        }
        return limpio;
    }

    private static String extraerExtension(String nombre) {
        int ultimoPunto = nombre.lastIndexOf('.');
        if (ultimoPunto <= 0 || ultimoPunto == nombre.length() - 1) {
            throw formatoNoPermitido();
        }
        return nombre.substring(ultimoPunto + 1).toLowerCase(Locale.ROOT);
    }

    private static void validarMimeDeclarado(String contentType, String extension) {
        if (contentType == null || contentType.isBlank()) {
            return;
        }
        String mime = contentType.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
        boolean valido = switch (extension) {
            case "pdf" -> "application/pdf".equals(mime);
            case "png" -> "image/png".equals(mime);
            case "jpg", "jpeg" -> "image/jpeg".equals(mime) || "image/pjpeg".equals(mime);
            default -> false;
        };
        if (!valido) {
            throw formatoNoPermitido();
        }
    }

    private static byte[] leerAcotado(MultipartFile archivo, long maxBytes) {
        try (InputStream in = archivo.getInputStream();
                ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            long total = 0;
            int leidos;
            while ((leidos = in.read(buffer)) != -1) {
                total += leidos;
                if (total > maxBytes) {
                    throw demasiadoGrande(maxBytes);
                }
                out.write(buffer, 0, leidos);
            }
            return out.toByteArray();
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No se pudo leer el archivo enviado.");
        }
    }

    private static void rechazarEjecutablesOScripts(byte[] data) {
        if (data.length >= 2 && data[0] == 'M' && data[1] == 'Z') {
            throw formatoNoPermitido();
        }
        if (data.length >= 4 && data[0] == 0x7F && data[1] == 'E' && data[2] == 'L' && data[3] == 'F') {
            throw formatoNoPermitido();
        }
        if (data.length >= 2 && data[0] == '#' && data[1] == '!') {
            throw formatoNoPermitido();
        }
        if (data.length >= 4 && data[0] == 'P' && data[1] == 'K' && data[2] == 0x03 && data[3] == 0x04) {
            throw formatoNoPermitido();
        }
        int muestra = Math.min(data.length, 64);
        String inicio = new String(data, 0, muestra, StandardCharsets.ISO_8859_1).trim().toLowerCase(Locale.ROOT);
        if (inicio.startsWith("<!doctype") || inicio.startsWith("<html") || inicio.startsWith("<svg")
                || inicio.startsWith("<?xml") || inicio.startsWith("<script")) {
            throw formatoNoPermitido();
        }
    }

    private static String validarPdf(byte[] data) {
        if (data.length < 16) {
            throw formatoNoPermitido();
        }
        boolean cabecera = data[0] == '%' && data[1] == 'P' && data[2] == 'D' && data[3] == 'F' && data[4] == '-'
                && (data[5] == '1' || data[5] == '2') && data[6] == '.';
        if (!cabecera) {
            throw formatoNoPermitido();
        }
        int inicioCola = Math.max(0, data.length - 2048);
        String cola = new String(data, inicioCola, data.length - inicioCola, StandardCharsets.ISO_8859_1);
        if (!cola.contains("%%EOF")) {
            throw formatoNoPermitido();
        }
        return "application/pdf";
    }

    private static String validarImagen(byte[] data, String formato, String mimeCanonico, long maxPixeles) {
        if ("PNG".equals(formato)) {
            if (data.length < 24) throw formatoNoPermitido();
            for (int i = 0; i < FIRMA_PNG.length; i++) {
                if (data[i] != FIRMA_PNG[i]) throw formatoNoPermitido();
            }
        } else {
            if (data.length < 16 || data[0] != (byte) 0xFF || data[1] != (byte) 0xD8 || data[2] != (byte) 0xFF) {
                throw formatoNoPermitido();
            }
        }

        Iterator<ImageReader> lectores = ImageIO.getImageReadersByFormatName(formato);
        if (!lectores.hasNext()) {
            throw new IllegalStateException("Lector de imagen no disponible para " + formato);
        }
        ImageReader lector = lectores.next();
        try (MemoryCacheImageInputStream entrada = new MemoryCacheImageInputStream(new ByteArrayInputStream(data))) {
            lector.setInput(entrada, true, true);
            int ancho = lector.getWidth(0);
            int alto = lector.getHeight(0);
            if (ancho <= 0 || alto <= 0) {
                throw formatoNoPermitido();
            }
            if ((long) ancho * alto > maxPixeles) {
                throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                        "La imagen supera la resolución máxima permitida.");
            }
            return mimeCanonico;
        } catch (IOException | IllegalArgumentException ex) {
            throw formatoNoPermitido();
        } finally {
            lector.dispose();
        }
    }

    private static String sha256(byte[] contenido) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(contenido);
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 no disponible.", ex);
        }
    }

    private static ResponseStatusException formatoNoPermitido() {
        return new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "Formato no admitido o contenido inválido. Solo se permiten archivos PDF, PNG y JPG/JPEG.");
    }

    private static ResponseStatusException demasiadoGrande(long maxBytes) {
        long mb = Math.max(1L, maxBytes / (1024L * 1024L));
        return new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                "El archivo supera el tamaño máximo permitido de " + mb + " MB.");
    }
}
