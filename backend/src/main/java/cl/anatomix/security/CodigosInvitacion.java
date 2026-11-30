package cl.anatomix.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.Locale;
import java.util.regex.Pattern;

/** Utilidad criptográfica para generar, normalizar y resumir códigos de invitación privada. */
public final class CodigosInvitacion {
    private static final char[] ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".toCharArray();
    private static final int LONGITUD_CODIGO = 8;
    private static final Pattern PATRON_VALIDO = Pattern.compile("^[A-Z0-9]{6,32}$");
    private static final SecureRandom ALEATORIO = new SecureRandom();

    private CodigosInvitacion() {}

    /** Genera un código aleatorio no predecible de 8 caracteres (40 bits de entropía, sin 0/O/1/I). */
    public static String generar() {
        char[] resultado = new char[LONGITUD_CODIGO];
        for (int i = 0; i < LONGITUD_CODIGO; i++) {
            resultado[i] = ALFABETO[ALEATORIO.nextInt(ALFABETO.length)];
        }
        return new String(resultado);
    }

    /** Normaliza un código ingresado por usuario; devuelve null si no cumple formato válido. */
    public static String normalizar(String entrada) {
        if (entrada == null) return null;
        String limpio = entrada.trim().replace("-", "").replace(" ", "").toUpperCase(Locale.ROOT);
        return PATRON_VALIDO.matcher(limpio).matches() ? limpio : null;
    }

    /** Calcula el digest SHA-256 hexadecimal en minúsculas de un código normalizado. */
    public static String sha256(String codigoNormalizado) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(codigoNormalizado.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 no disponible en la JVM.", ex);
        }
    }
}
