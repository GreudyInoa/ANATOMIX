package cl.anatomix.validation;

import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Sanitizador de lista blanca estricta para apuntes enriquecidos (sin atributos, sin scripts ni XSS). */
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
