package cl.anatomix.service.impl;

import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Valida que las conexiones objetivo de la semilla demo apunten únicamente a loopback local o a
 * nombres de servicio Docker privados explícitamente autorizados con sufijo {@code -demo}/{@code _demo}.
 */
final class ValidadorHostDemo {
    private static final Pattern SERVICIO_DEMO_INTERNO =
            Pattern.compile("^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?[-_]demo$");

    @FunctionalInterface
    interface ResolvedorDns {
        InetAddress[] resolver(String host) throws UnknownHostException;
    }

    private ValidadorHostDemo() {}

    static Set<String> parsearHostsPermitidos(String csv) {
        if (csv == null || csv.isBlank()) {
            return Set.of();
        }
        return Arrays.stream(csv.split(","))
                .map(s -> s.trim().toLowerCase(Locale.ROOT))
                .filter(s -> SERVICIO_DEMO_INTERNO.matcher(s).matches())
                .collect(Collectors.toUnmodifiableSet());
    }

    static boolean esHostLoopback(String host) {
        if (host == null || host.isBlank()) {
            return false;
        }
        String h = host.trim().toLowerCase(Locale.ROOT);
        return "127.0.0.1".equals(h) || "localhost".equals(h) || "::1".equals(h) || "[::1]".equals(h);
    }

    static boolean esDireccionPrivadaOLocal(InetAddress direccion) {
        if (direccion == null || direccion.isAnyLocalAddress() || direccion.isMulticastAddress()) {
            return false;
        }
        if (direccion.isLoopbackAddress() || direccion.isSiteLocalAddress() || direccion.isLinkLocalAddress()) {
            return true;
        }
        byte[] bytes = direccion.getAddress();
        return bytes.length == 16 && (bytes[0] & 0xfe) == 0xfc;
    }

    static boolean esHostAutorizado(String host, Set<String> hostsPermitidos) {
        return esHostAutorizado(host, hostsPermitidos, InetAddress::getAllByName);
    }

    static boolean esHostAutorizado(String host, Set<String> hostsPermitidos, ResolvedorDns resolvedorDns) {
        if (host == null || host.isBlank()) {
            return false;
        }
        String h = host.trim().toLowerCase(Locale.ROOT);
        if (esHostLoopback(h)) {
            return true;
        }
        if (hostsPermitidos == null || !SERVICIO_DEMO_INTERNO.matcher(h).matches() || !hostsPermitidos.contains(h)) {
            return false;
        }
        try {
            InetAddress[] direcciones = resolvedorDns.resolver(h);
            if (direcciones == null || direcciones.length == 0) {
                return false;
            }
            for (InetAddress direccion : direcciones) {
                if (!esDireccionPrivadaOLocal(direccion)) {
                    return false;
                }
            }
            return true;
        } catch (UnknownHostException ex) {
            return false;
        }
    }

    static String extraerHostJdbcPostgres(String urlJdbc) {
        if (urlJdbc == null || !urlJdbc.toLowerCase(Locale.ROOT).startsWith("jdbc:postgresql://")) {
            throw new IllegalStateException("URL JDBC no reconocida para demostración local.");
        }
        String sinPrefijo = urlJdbc.substring("jdbc:postgresql://".length());
        int finAutoridad = sinPrefijo.indexOf('/');
        String autoridad = finAutoridad >= 0 ? sinPrefijo.substring(0, finAutoridad) : sinPrefijo;
        if (autoridad.contains(",")) {
            throw new IllegalStateException("No se permiten múltiples hosts JDBC en la demostración.");
        }
        URI uri = URI.create(urlJdbc.substring("jdbc:".length()));
        return uri.getHost();
    }

    static boolean esMongoUriAutorizada(String uriTexto, Set<String> hostsPermitidos) {
        return esMongoUriAutorizada(uriTexto, hostsPermitidos, InetAddress::getAllByName);
    }

    static boolean esMongoUriAutorizada(String uriTexto, Set<String> hostsPermitidos, ResolvedorDns resolvedorDns) {
        if (uriTexto == null || uriTexto.isBlank()) {
            return false;
        }
        String limpia = uriTexto.trim();
        if (!limpia.toLowerCase(Locale.ROOT).startsWith("mongodb://")) {
            return false;
        }
        try {
            String sinEsquema = limpia.substring("mongodb://".length());
            int finAutoridad = sinEsquema.indexOf('/');
            String autoridad = finAutoridad >= 0 ? sinEsquema.substring(0, finAutoridad) : sinEsquema;
            int at = autoridad.lastIndexOf('@');
            String segmentoHosts = at >= 0 ? autoridad.substring(at + 1) : autoridad;
            if (segmentoHosts.contains(",")) {
                return false;
            }
            URI uri = URI.create(limpia);
            return esHostAutorizado(uri.getHost(), hostsPermitidos, resolvedorDns);
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }
}
