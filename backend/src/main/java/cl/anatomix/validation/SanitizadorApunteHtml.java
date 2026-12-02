package cl.anatomix.validation;

import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Sanitizador HTML basado en lista blanca estricta para apuntes personales y fichas asignadas.
 *
 * <p>Elimina bytes nulos, comentarios HTML y bloques peligrosos ({@code script}, {@code style},
 * {@code iframe}, {@code svg}, etc.), descarta cualquier atributo en etiquetas y permite
 * exclusivamente etiquetas de formato estructural seguro ({@code p}, {@code br}, {@code strong},
 * {@code b}, {@code em}, {@code i}, {@code u}, {@code ul}, {@code ol}, {@code li}, {@code h2},
 * {@code h3}, {@code h4}), normalizando {@code div} a {@code p} y {@code h1} a {@code h2}.
 */
public final class SanitizadorApunteHtml {
    private static final Set<String> ETIQUETAS_PERMITIDAS = Set.of(
            "p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li", "h2", "h3", "h4");

    private static final Pattern BLOQUES_PELIGROSOS = Pattern.compile(
            "<(script|style|iframe|object|embed|svg|math|form|template)\\b[^>]*>[\\s\\S]*?</\\1>",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern COMENTARIOS_HTML = Pattern.compile("<!--[\\s\\S]*?-->");
    private static final Pattern TOKEN_TAG = Pattern.compile("<(/?)([a-zA-Z][a-zA-Z0-9-]*)\\b[^>]*?>");
    private static final Pattern TAG_GENERICO = Pattern.compile("<[^>]*>");

    private SanitizadorApunteHtml() {}

    /**
     * Sanitiza una cadena HTML conservando solo texto escapado y etiquetas estructurales permitidas sin atributos.
     *
     * @param entrada contenido HTML o texto plano recibido desde el cliente.
     * @return cadena HTML segura (vacía si {@code entrada} es {@code null}).
     */
    public static String sanitizar(String entrada) {
        if (entrada == null) return "";
        String limpio = entrada.replace("\0", "");
        limpio = COMENTARIOS_HTML.matcher(limpio).replaceAll("");
        limpio = BLOQUES_PELIGROSOS.matcher(limpio).replaceAll("");

        StringBuilder salida = new StringBuilder(limpio.length());
        Matcher m = TOKEN_TAG.matcher(limpio);
        int cursor = 0;
        while (m.find()) {
            salida.append(escaparTexto(limpio.substring(cursor, m.start())));
            boolean cierre = "/".equals(m.group(1));
            String nombre = m.group(2).toLowerCase(Locale.ROOT);
            if ("div".equals(nombre)) {
                nombre = "p";
            } else if ("h1".equals(nombre)) {
                nombre = "h2";
            }
            if (ETIQUETAS_PERMITIDAS.contains(nombre)) {
                if ("br".equals(nombre)) {
                    if (!cierre) salida.append("<br>");
                } else {
                    salida.append(cierre ? "</" : "<").append(nombre).append('>');
                }
            }
            cursor = m.end();
        }
        salida.append(escaparTexto(limpio.substring(cursor)));
        return salida.toString().trim();
    }

    /**
     * Extrae el texto plano visible eliminando etiquetas HTML y decodificando entidades básicas.
     *
     * @param html contenido HTML previamente sanitizado.
     * @return texto visible con espacios colapsados y recortados.
     */
    public static String extraerTextoVisible(String html) {
        if (html == null || html.isBlank()) return "";
        String sinTags = TAG_GENERICO.matcher(html).replaceAll(" ");
        return sinTags.replace("&nbsp;", " ")
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replaceAll("\\s+", " ")
                .trim();
    }

    private static String escaparTexto(String texto) {
        return texto.replace("<", "&lt;").replace(">", "&gt;");
    }
}
