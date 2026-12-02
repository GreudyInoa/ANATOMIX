package cl.anatomix;

import java.util.Arrays;
import cl.anatomix.config.InicializarDemoComando;
import cl.anatomix.config.RecuperacionAdminComando;
import cl.anatomix.service.ProvisionAdminService;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;

@SpringBootApplication
public class AnatomixApplication {

    static {
        // Evita que una variable DEBUG global habilite trazas al usar el punto de entrada real.
        System.setProperty("debug", "false");
    }

    public static void main(String[] args) {
        if (Arrays.asList(args).contains(RecuperacionAdminComando.COMANDO)) {
            // Proceso de un solo uso: termina siempre con código explícito y sin dejar servidor activo.
            System.exit(RecuperacionAdminComando.ejecutar(args, AnatomixApplication.class));
        }
        if (Arrays.asList(args).contains(InicializarDemoComando.COMANDO)) {
            System.exit(InicializarDemoComando.ejecutar(args, AnatomixApplication.class));
        }
        if (Arrays.asList(args).contains("provisionar-admin")) {
            if (args.length != 1) {
                throw new IllegalArgumentException("La provisión local admite solo el comando provisionar-admin.");
            }
            try (ConfigurableApplicationContext contexto = new SpringApplicationBuilder(AnatomixApplication.class)
                    .web(WebApplicationType.NONE).run("--spring.main.web-application-type=none")) {
                contexto.getBean(ProvisionAdminService.class).provisionar(
                        System.getenv("ANATOMIX_ADMIN_EMAIL"), System.getenv("ANATOMIX_ADMIN_PASSWORD"));
            }
            return;
        }
        SpringApplication.run(AnatomixApplication.class, args);
    }
}
