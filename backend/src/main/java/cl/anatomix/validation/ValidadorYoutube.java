package cl.anatomix.validation;

import java.net.URI;
import java.net.URISyntaxException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/**
 * Validador estricto de enlaces HTTPS de YouTube.
 * No realiza solicitudes de red ni consulta metadatos externos; únicamente parsea y normaliza la URL y el ID.
 */
public final class ValidadorYoutube {
    private static final Set<String> HOSTS_PERMITIDOS = Set.of(
            "youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be");
    private static final Pattern ID_VALIDO = Pattern.compile("^[A-Za-z0-9_-]{11}$");
    private static final Pattern RUTA_YOUTU_BE = Pattern.compile("^/([A-Za-z0-9_-]{11})/?$");
    private static final Pattern RUTA_EMBED_O_SHORTS = Pattern.compile("^/(?:embed|shorts)/([A-Za-z0-9_-]{11})/?$");

    private ValidadorYoutube() {}

    /**
     * Resultado de una URL de YouTube validada y normalizada a formato canónico.
     *
     * @param videoId identificador alfanumérico de 11 caracteres del video.
     * @param urlNormalizada enlace canónico {@code https://www.youtube.com/watch?v=<videoId>}.
     */
    public record ResultadoYoutube(String videoId, String urlNormalizada) {}

    /**
     * Valida una URL HTTPS perteneciente a dominios autorizados de YouTube ({@code youtube.com},
     * {@code www.youtube.com}, {@code m.youtube.com} o {@code youtu.be}) sin credenciales ni
     * puertos explícitos y extrae su identificador de video.
     *
     * @param urlEntrada cadena de enlace proporcionada por el usuario.
     * @return identificador del video y URL canónica normalizada.
     * @throws ResponseStatusException 400 si la URL es nula, usa un esquema/host no admitido o no contiene un identificador de video válido.
     */
    public static ResultadoYoutube parsear(String urlEntrada) {
        if (urlEntrada == null || urlEntrada.isBlank()) {
            throw invalido("Ingresa un enlace HTTPS de YouTube.");
        }
        String limpia = urlEntrada.trim();
        if (limpia.length() > 500 || contieneCaracteresProhibidos(limpia)) {
            throw invalido("Ingresa un enlace HTTPS válido de YouTube.");
        }
        URI uri;
        try {
            uri = new URI(limpia);
        } catch (URISyntaxException ex) {
            throw invalido("El enlace de YouTube no tiene un formato válido.");
        }
        if (uri.getScheme() == null || !"https".equalsIgnoreCase(uri.getScheme())) {
            throw invalido("Solo se admiten enlaces HTTPS de YouTube.");
        }
        String rawAuthority = uri.getRawAuthority();
        if (rawAuthority == null || rawAuthority.isBlank() || uri.getRawUserInfo() != null
                || rawAuthority.contains("@") || rawAuthority.contains(":") || uri.getPort() != -1) {
            throw invalido("El enlace de YouTube no puede incluir credenciales ni puertos explícitos.");
        }
        String host = uri.getHost();
        if (host == null || !HOSTS_PERMITIDOS.contains(host.toLowerCase(Locale.ROOT))) {
            throw invalido("Solo se permiten enlaces de youtube.com o youtu.be.");
        }
        String hostNorm = host.toLowerCase(Locale.ROOT);
        String rawPath = uri.getRawPath();
        if (rawPath == null || rawPath.isEmpty() || rawPath.contains("..") || rawPath.contains("//")
                || rawPath.contains("\\") || contieneEscapeProhibido(rawPath)) {
            throw invalido("La ruta del enlace de YouTube no es admitida.");
        }

        String videoId = "youtu.be".equals(hostNorm)
                ? extraerDeYoutuBe(rawPath)
                : extraerDeYoutubeCom(rawPath, uri.getRawQuery());

        if (videoId == null || !ID_VALIDO.matcher(videoId).matches()) {
            throw invalido("No se pudo identificar un ID de video válido en el enlace de YouTube.");
        }
        return new ResultadoYoutube(videoId, "https://www.youtube.com/watch?v=" + videoId);
    }

    private static String extraerDeYoutuBe(String rawPath) {
        Matcher m = RUTA_YOUTU_BE.matcher(rawPath);
        if (!m.matches()) {
            throw invalido("Usa un enlace directo de video en youtu.be/<id>.");
        }
        return m.group(1);
    }

    private static String extraerDeYoutubeCom(String rawPath, String rawQuery) {
        if ("/watch".equals(rawPath)) {
            if (rawQuery == null || rawQuery.isBlank()) {
                throw invalido("El enlace de YouTube debe incluir el parámetro v con el identificador del video.");
            }
            String encontrado = null;
            for (String par : rawQuery.split("&")) {
                if (par.isEmpty()) continue;
                int eq = par.indexOf('=');
                String clave = eq >= 0 ? par.substring(0, eq) : par;
                if ("v".equals(clave)) {
                    if (encontrado != null) {
                        throw invalido("El enlace de YouTube contiene múltiples identificadores de video.");
                    }
                    String rawVal = eq >= 0 ? par.substring(eq + 1) : "";
                    try {
                        encontrado = URLDecoder.decode(rawVal, StandardCharsets.UTF_8);
                    } catch (IllegalArgumentException ex) {
                        throw invalido("El identificador del video de YouTube no es válido.");
                    }
                }
            }
            if (encontrado == null) {
                throw invalido("El enlace de YouTube debe incluir el parámetro v con el identificador del video.");
            }
            return encontrado;
        }
        Matcher m = RUTA_EMBED_O_SHORTS.matcher(rawPath);
        if (m.matches()) {
            return m.group(1);
        }
        throw invalido("Solo se admiten enlaces de video de YouTube (/watch, /embed, /shorts o youtu.be).");
    }

    private static boolean contieneCaracteresProhibidos(String texto) {
        for (int i = 0; i < texto.length(); i++) {
            char c = texto.charAt(i);
            if (c <= 0x20 || c == 0x7F || c == '\\') {
                return true;
            }
        }
        return false;
    }

    private static boolean contieneEscapeProhibido(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        return lower.contains("%2f") || lower.contains("%5c") || lower.contains("%00");
    }

    private static ResponseStatusException invalido(String mensaje) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, mensaje);
    }
}
