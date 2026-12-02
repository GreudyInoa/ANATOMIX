package cl.anatomix.validation;

import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.MemoryCacheImageInputStream;
import javax.imageio.stream.MemoryCacheImageOutputStream;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/**
 * Utilidad de validación y recodificación defensiva de comprobantes PNG para solicitudes docentes.
 *
 * <p>Verifica tamaño (máximo 2 MiB), tipo {@code image/png} y resolución (máximo 4 millones de
 * píxeles) antes de decodificar, y redibuja la imagen en un {@link BufferedImage} limpio para
 * descartar metadatos o chunks auxiliares potencialmente maliciosos.
 */
public final class ComprobantePng {
    private static final int MAX_BYTES = 2 * 1024 * 1024;
    private static final int MAX_PIXELES = 4_000_000;

    private ComprobantePng() {}

    /**
     * Valida un archivo multipart PNG y lo recodifica conservando únicamente sus píxeles ARGB.
     *
     * @param archivo archivo multipart enviado en la solicitud docente.
     * @return bytes del PNG recodificado sin metadatos originales.
     * @throws ResponseStatusException 400 si falta el archivo; 413 si excede 2 MiB o 4 millones de píxeles; 415 si no es un PNG decodificable válido.
     */
    public static byte[] recodificar(MultipartFile archivo) {
        if (archivo == null || archivo.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Adjunta el comprobante.");
        }
        if (archivo.getSize() > MAX_BYTES) {
            throw demasiadoGrande();
        }
        if (!"image/png".equalsIgnoreCase(archivo.getContentType())) {
            throw formatoInvalido();
        }
        ImageReader lector = ImageIO.getImageReadersByFormatName("PNG").next();
        try (InputStream flujo = archivo.getInputStream();
                MemoryCacheImageInputStream entrada = new MemoryCacheImageInputStream(flujo)) {
            lector.setInput(entrada, true, true);
            int ancho = lector.getWidth(0);
            int alto = lector.getHeight(0);
            if (ancho <= 0 || alto <= 0) {
                throw formatoInvalido();
            }
            if ((long) ancho * alto > MAX_PIXELES) {
                throw demasiadoGrande();
            }
            BufferedImage original = lector.read(0);
            BufferedImage limpio = new BufferedImage(ancho, alto, BufferedImage.TYPE_INT_ARGB);
            Graphics2D dibujo = limpio.createGraphics();
            try {
                dibujo.drawImage(original, 0, 0, null);
            } finally {
                dibujo.dispose();
            }
            ByteArrayOutputStream salida = new ByteArrayOutputStream();
            try (MemoryCacheImageOutputStream imagen = new MemoryCacheImageOutputStream(salida)) {
                if (!ImageIO.write(limpio, "PNG", imagen)) {
                    throw new IllegalStateException("Codificador PNG no disponible.");
                }
            }
            if (salida.size() > MAX_BYTES) {
                throw demasiadoGrande();
            }
            return salida.toByteArray();
        } catch (IOException | IllegalArgumentException ex) {
            throw formatoInvalido();
        } finally {
            lector.dispose();
        }
    }

    private static ResponseStatusException formatoInvalido() {
        return new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Adjunta una imagen PNG válida.");
    }

    private static ResponseStatusException demasiadoGrande() {
        return new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                "El comprobante admite hasta 2 MiB y cuatro millones de píxeles.");
    }
}
