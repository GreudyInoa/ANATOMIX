package cl.anatomix.service.impl;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

@Component
public class ExtractorContenidoAnatomico {
    public record Extraccion(String descripcion, String funcion, List<String> datos, List<String> enfermedades) {}
    private record Frase(String seccion, String texto) {}

    public boolean identidadValida(MediaWikiService.Articulo articulo, List<String> nombres, List<String> contexto) {
        if (articulo == null || articulo.ambiguo() || articulo.texto().isBlank()) return false;
        String titulo = normalizar(articulo.titulo());
        String inicio = normalizar(articulo.texto().split("\\n")[0]);
        return nombres.stream().map(ExtractorContenidoAnatomico::normalizar).anyMatch(titulo::equals)
                && nombres.stream().anyMatch(nombre -> contiene(inicio, nombre))
                && contexto.stream().filter(termino -> nombres.stream().noneMatch(n -> normalizar(n).equals(normalizar(termino))))
                        .anyMatch(termino -> contiene(inicio, termino));
    }

    public Extraccion extraer(MediaWikiService.Articulo articulo, List<String> nombres) {
        return extraerTexto(articulo.texto(), articulo.enlaces(), nombres);
    }

    public Extraccion extraerTexto(String texto, List<String> enlaces, List<String> nombres) {
        List<Frase> frases = frases(texto);
        String descripcion = frases.stream().filter(f -> f.seccion().isEmpty())
                .map(Frase::texto).filter(f -> nombres.stream().anyMatch(n -> contiene(f, n)))
                .filter(f -> normalizar(f).matches(".*\\b(es|son|se llama|se denomina)\\b.*"))
                .filter(f -> completa(f) && f.length() <= 600 && f.length() >= 35).findFirst().orElse(null);
        String funcion = frases.stream().filter(f -> f.seccion().isEmpty() || f.seccion().matches(".*(funcion|fisiologia).*"))
                .filter(f -> f.seccion().equals("funcion") || normalizar(f.texto()).matches(".*\\b(funcion|proposito|responsable|permite|permiten|transmite|transmitir|refracta|protege|proteger|nutre|producen|produce|transforma|mantiene|contribuye a mantener|impulsos nerviosos)\\b.*"))
                .filter(f -> f.seccion().equals("funcion") || nombres.stream().anyMatch(n -> contiene(f.texto(), n))
                        || normalizar(f.texto()).matches("^(su funcion|su proposito|es responsable|se trata de).*"))
                .map(Frase::texto).filter(f -> !f.equals(descripcion))
                .filter(f -> completa(f) && f.length() <= 500 && f.length() >= 30).findFirst().orElse(null);
        List<String> datos = frases.stream().filter(f -> f.seccion().isEmpty() || f.seccion().matches(".*(anatomia|composicion|estructura).*"))
                .map(Frase::texto).filter(f -> !f.equals(descripcion) && !f.equals(funcion))
                .filter(f -> completa(f) && f.length() >= 45 && f.length() <= 180 && f.split("\\s+").length <= 30)
                .filter(f -> nombres.stream().anyMatch(n -> contiene(f, n)))
                .filter(f -> !normalizar(f).matches(".*\\b(enfermedad|sindrome|tratamiento|cirugia|dolencia|lesion|patologia|animales|gatos|perros|ratones|primates|aproximadamente|dioptrias|micrometros)\\b.*"))
                .filter(f -> !normalizar(f).matches("^(este|esta|esto|estos|estas|su|sus|se|por ello|por tanto)\\b.*"))
                .filter(f -> !normalizar(f).matches(".*\\b(terminos medicos|griego|latin|prefijo|fenomeno se conoce)\\b.*"))
                .filter(f -> !f.contains(":") && !f.contains("(") && !f.matches(".*[0-9].*"))
                .distinct().limit(3).toList();
        List<String> enfermedades = new ArrayList<>();
        for (Frase frase : frases) {
            boolean patologia = frase.seccion().matches(".*(enfermedad|patologia|trastorno|significacion clinica).*");
            boolean relacionDirecta = nombres.stream().anyMatch(n -> contiene(frase.texto(), n))
                    && normalizar(frase.texto()).matches(".*\\b(afecta|afectan|enfermedad|dolencia|lesion|inflamacion)\\b.*");
            if (!patologia && !relacionDirecta) continue;
            for (String enlace : enlaces) {
                if (enlace.length() >= 3 && enlace.length() <= 80 && contieneNombre(frase.texto(), enlace)
                        && (relacionDirecta || normalizar(frase.texto()).startsWith(normalizar(enlace)))) enfermedades.add(enlace);
            }
        }
        if (funcion == null && descripcion != null) {
            var predicado = java.util.regex.Pattern.compile("(?i)\\b(?:encargad[oa] de|cuya función es)\\s+(.+)").matcher(descripcion);
            if (predicado.find()) {
                String definicion = descripcion.substring(0, predicado.start()).replaceAll("[,; ]+$", "") + ".";
                return new Extraccion(definicion, "Su función es " + predicado.group(1), datos,
                        enfermedades.stream().distinct().limit(8).toList());
            }
        }
        return new Extraccion(descripcion, funcion, datos, enfermedades.stream().distinct().limit(8).toList());
    }

    private List<Frase> frases(String texto) {
        List<Frase> frases = new ArrayList<>();
        String seccion = "";
        for (String linea : texto.replaceAll("(?<=[\\p{L},])\\n(?=[\\p{Ll}])", " ").split("\\n")) {
            if (linea.trim().startsWith("==")) {
                seccion = normalizar(linea.replace("=", "").trim());
                continue;
            }
            if (seccion.matches(".*(referencia|enlace externo|vease|bibliografia|etimologia).*")) continue;
            String limpia = HtmlUtils.htmlUnescape(linea.replaceAll("<[^>]*>", " "))
                    .replaceAll("[\\p{Cf}\\p{Cc}]", "").replaceAll("\\[[0-9, ]+\\]", "")
                    .replaceAll("\\s+", " ").trim();
            for (String frase : limpia.split("(?<=[.!?])\\s+(?=[A-ZÁÉÍÓÚÜÑ¿¡])")) {
                if (!frase.isBlank()) frases.add(new Frase(seccion, frase));
            }
        }
        return frases;
    }

    private static boolean completa(String texto) { return texto.matches(".*[.!?]$"); }

    private static boolean contieneNombre(String texto, String nombre) {
        return contiene(texto, nombre) || contiene(texto, nombre + "s");
    }

    public static boolean contiene(String texto, String termino) {
        return java.util.regex.Pattern.compile("(?<![\\p{L}])" + java.util.regex.Pattern.quote(normalizar(termino))
                + "(?![\\p{L}])").matcher(normalizar(texto)).find();
    }

    public static String normalizar(String texto) {
        return Normalizer.normalize(texto == null ? "" : texto, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT).trim();
    }
}
