package cl.anatomix.config;

import cl.anatomix.service.SemillaDemoService;
import java.io.Console;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;

/**
 * Comando local de un solo uso para inicializar la base de datos aislada de demostración académica.
 *
 * <p>No abre puertos HTTP y exige simultáneamente: argumento {@code inicializar-demo}, perfil
 * {@code demo} activo (prohibido junto con {@code prod}), bandera explícita
 * {@code ANATOMIX_DEMO_SEED_HABILITADA=SI} y credenciales suministradas por variables de entorno o
 * consola interactiva segura. Códigos de salida: 0 éxito; 1 error inesperado; 2 deshabilitado o
 * entorno rechazado; 3 credenciales o argumentos incompletos.
 */
public final class InicializarDemoComando {
    public static final String COMANDO = "inicializar-demo";
    static final String VAR_HABILITADO = "ANATOMIX_DEMO_SEED_HABILITADA";
    static final String VAR_PASSWORD_COMUN = "ANATOMIX_DEMO_PASSWORD_COMUN";
    static final String VAR_PASSWORD_ADMIN = "ANATOMIX_DEMO_ADMIN_PASSWORD";
    static final String VAR_PASSWORD_DOCENTE = "ANATOMIX_DEMO_DOCENTE_PASSWORD";
    static final String VAR_PASSWORD_EST1 = "ANATOMIX_DEMO_ESTUDIANTE_1_PASSWORD";
    static final String VAR_PASSWORD_EST2 = "ANATOMIX_DEMO_ESTUDIANTE_2_PASSWORD";
    static final String VAR_PASSWORD_SOLICITANTE = "ANATOMIX_DEMO_SOLICITANTE_PASSWORD";

    private InicializarDemoComando() {}

    public static int ejecutar(String[] args, Class<?> aplicacion) {
        List<String> perfilesArg = new ArrayList<>();
        for (String arg : args) {
            if (COMANDO.equals(arg)) {
                continue;
            }
            if (arg != null && arg.startsWith("--spring.profiles.active=")) {
                perfilesArg.add(arg);
                continue;
            }
            return fallo(3, "Argumento no admitido: " + arg + ". Usa solo '" + COMANDO
                    + "' y opcionalmente '--spring.profiles.active=demo'.");
        }

        if (!"SI".equalsIgnoreCase(limpiar(System.getenv(VAR_HABILITADO)))) {
            return fallo(2, "Inicialización demo deshabilitada. Define " + VAR_HABILITADO
                    + "=SI solo durante esta operación.");
        }

        String perfilesCombinados = resolverPerfiles(perfilesArg, System.getenv("SPRING_PROFILES_ACTIVE"));
        if (contienePerfil(perfilesCombinados, "prod")) {
            return fallo(2, "La inicialización de demostración está prohibida en el perfil prod.");
        }
        if (!contienePerfil(perfilesCombinados, "demo")) {
            return fallo(2, "Activa explícitamente el perfil 'demo' con --spring.profiles.active=demo "
                    + "o SPRING_PROFILES_ACTIVE=demo.");
        }

        SemillaDemoService.CredencialesDemo credenciales = leerCredenciales();
        if (credenciales == null) {
            return fallo(3, "Faltan contraseñas de demostración (mínimo 12 caracteres). Define "
                    + VAR_PASSWORD_ADMIN + ", " + VAR_PASSWORD_DOCENTE + ", " + VAR_PASSWORD_EST1 + ", "
                    + VAR_PASSWORD_EST2 + " y " + VAR_PASSWORD_SOLICITANTE + " (o " + VAR_PASSWORD_COMUN
                    + "), o ejecuta el comando en una consola interactiva.");
        }

        List<String> springArgs = new ArrayList<>();
        springArgs.add("--spring.main.web-application-type=none");
        springArgs.add("--anatomix.papelera.scheduler-habilitado=false");
        springArgs.addAll(perfilesArg);

        try (ConfigurableApplicationContext contexto = new SpringApplicationBuilder(aplicacion)
                .web(WebApplicationType.NONE)
                .run(springArgs.toArray(String[]::new))) {
            SemillaDemoService.ResumenSemillaDemo resumen = contexto.getBean(SemillaDemoService.class)
                    .inicializar(credenciales);
            imprimirResumen(resumen);
            return 0;
        } catch (IllegalStateException ex) {
            return fallo(2, ex.getMessage());
        } catch (IllegalArgumentException ex) {
            return fallo(3, ex.getMessage());
        } catch (RuntimeException ex) {
            // No se imprime la traza ni detalles internos para evitar filtrar cadenas de conexión.
            return fallo(1, "No se pudo completar la inicialización (" + ex.getClass().getSimpleName()
                    + "): " + ex.getMessage());
        }
    }

    private static SemillaDemoService.CredencialesDemo leerCredenciales() {
        String comun = System.getenv(VAR_PASSWORD_COMUN);
        String admin = resolverClave(VAR_PASSWORD_ADMIN, comun, "Administrador (" + SemillaDemoService.EMAIL_ADMIN + ")");
        String docente = resolverClave(VAR_PASSWORD_DOCENTE, comun, "Docente (" + SemillaDemoService.EMAIL_DOCENTE + ")");
        String est1 = resolverClave(VAR_PASSWORD_EST1, comun, "Estudiante 1 (" + SemillaDemoService.EMAIL_ESTUDIANTE_1 + ")");
        String est2 = resolverClave(VAR_PASSWORD_EST2, comun, "Estudiante 2 (" + SemillaDemoService.EMAIL_ESTUDIANTE_2 + ")");
        String solicitante = resolverClave(
                VAR_PASSWORD_SOLICITANTE, comun, "Solicitante docente (" + SemillaDemoService.EMAIL_SOLICITANTE + ")");
        if (estaVacia(admin) || estaVacia(docente) || estaVacia(est1) || estaVacia(est2) || estaVacia(solicitante)) {
            return null;
        }
        return new SemillaDemoService.CredencialesDemo(admin, docente, est1, est2, solicitante);
    }

    private static String resolverClave(String varEspecifica, String fallbackComun, String descripcion) {
        String especifica = System.getenv(varEspecifica);
        if (!estaVacia(especifica)) {
            return especifica;
        }
        if (!estaVacia(fallbackComun)) {
            return fallbackComun;
        }
        Console consola = System.console();
        if (consola == null) {
            return null;
        }
        char[] leida = consola.readPassword("Contraseña para %s (mínimo 12 caracteres): ", descripcion);
        return leida == null ? null : new String(leida);
    }

    private static String resolverPerfiles(List<String> perfilesArg, String envPerfiles) {
        StringBuilder sb = new StringBuilder();
        if (envPerfiles != null && !envPerfiles.isBlank()) {
            sb.append(envPerfiles).append(',');
        }
        for (String arg : perfilesArg) {
            sb.append(arg.substring("--spring.profiles.active=".length())).append(',');
        }
        return sb.toString();
    }

    private static boolean contienePerfil(String listaComas, String buscado) {
        for (String p : listaComas.split(",")) {
            if (buscado.equalsIgnoreCase(p.trim().toLowerCase(Locale.ROOT))) {
                return true;
            }
        }
        return false;
    }

    private static void imprimirResumen(SemillaDemoService.ResumenSemillaDemo r) {
        System.out.println("=== ANATOMIX · Entorno de demostración académica inicializado ===");
        System.out.println("PostgreSQL demo : " + r.baseDatosSql());
        System.out.println("MongoDB demo    : " + r.baseDatosMongo()
                + (r.mongoDisponible() ? " (eventos nuevos: " + r.eventosMongoRegistrados() + ")" : " (omitido/no disponible)"));
        System.out.println("Recursos        : creados=" + r.recursosCreados() + ", preservados=" + r.recursosExistentes());
        System.out.println("Código invitación curso publicado: " + r.codigoInvitacionCursoPublicado());
        System.out.println("Cuentas ficticias disponibles (las contraseñas NO se imprimen ni almacenan en texto plano):");
        for (var cuenta : r.cuentas()) {
            System.out.printf("  - %-36s | %-38s | roles=%s | %s%n",
                    cuenta.perfil(), cuenta.email(), cuenta.roles(), cuenta.creada() ? "CREADA" : "EXISTENTE");
        }
    }

    private static String limpiar(String valor) {
        return valor == null ? "" : valor.trim();
    }

    private static boolean estaVacia(String valor) {
        return valor == null || valor.isBlank();
    }

    private static int fallo(int codigo, String mensaje) {
        System.err.println("[inicializar-demo] " + mensaje);
        return codigo;
    }
}
