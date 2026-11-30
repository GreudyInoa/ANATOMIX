package cl.anatomix.config;

import java.io.Console;
import java.util.UUID;
import cl.anatomix.dto.RegistroIn;
import cl.anatomix.exception.RecuperacionAdminException;
import cl.anatomix.service.RecuperacionAdminService;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;

/**
 * Comando local de recuperación administrativa. No es un bean, no abre puertos y requiere, a la vez:
 * argumento exacto, variable de habilitación, consola interactiva y confirmación escrita del operador.
 * Códigos de salida: 0 éxito; 1 error inesperado; 2 deshabilitado; 3 entrada incompleta;
 * 4 sin confirmación; 5 contraseña inválida; 6 cuenta no elegible.
 */
public final class RecuperacionAdminComando {
    public static final String COMANDO = "recuperar-admin";
    static final String VAR_HABILITADO = "ANATOMIX_RECUPERACION_ADMIN_HABILITADA";
    static final String VAR_EMAIL = "ANATOMIX_RECUPERACION_ADMIN_EMAIL";
    static final String VAR_PASSWORD = "ANATOMIX_RECUPERACION_ADMIN_PASSWORD";

    private RecuperacionAdminComando() {}

    public static int ejecutar(String[] args, Class<?> aplicacion) {
        if (args.length != 1) {
            return fallo(3, "La recuperación admite solo el argumento " + COMANDO + ", sin parámetros adicionales.");
        }
        if (!"SI".equals(System.getenv(VAR_HABILITADO))) {
            return fallo(2, "Recuperación deshabilitada. Define " + VAR_HABILITADO + "=SI solo durante la operación.");
        }
        String email = RegistroIn.normalizarCorreo(System.getenv(VAR_EMAIL));
        String password = System.getenv(VAR_PASSWORD);
        if (email == null || email.isBlank() || password == null || password.isEmpty()) {
            return fallo(3, "Faltan las variables " + VAR_EMAIL + " o " + VAR_PASSWORD + ".");
        }
        Console consola = System.console();
        if (consola == null) {
            return fallo(4, "Se requiere una consola interactiva para confirmar la operación.");
        }
        String operador = System.getProperty("user.name");
        String frase = "RECUPERAR " + email;
        consola.printf("Se reemplazará la contraseña de la cuenta ADMIN %s y se cerrarán sus sesiones.%n", email);
        String respuesta = consola.readLine("Para continuar escribe exactamente \"%s\": ", frase);
        if (!frase.equals(respuesta)) {
            return fallo(4, "Confirmación no coincide. No se realizó ningún cambio.");
        }
        try (ConfigurableApplicationContext contexto = new SpringApplicationBuilder(aplicacion)
                .web(WebApplicationType.NONE).run("--spring.main.web-application-type=none")) {
            UUID id = contexto.getBean(RecuperacionAdminService.class).recuperar(email, operador, password);
            System.out.println("Recuperación completada para la cuenta " + id + ". Sesiones anteriores invalidadas.");
            return 0;
        } catch (RecuperacionAdminException ex) {
            return fallo(ex.codigo(), ex.getMessage() + " No se realizó ningún cambio.");
        } catch (RuntimeException ex) {
            // No se imprime la traza: podría incluir datos de conexión.
            return fallo(1, "Error inesperado (" + ex.getClass().getSimpleName() + "). Revisa la configuración local.");
        }
    }

    private static int fallo(int codigo, String mensaje) {
        System.err.println("[recuperar-admin] " + mensaje);
        return codigo;
    }
}
