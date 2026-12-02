package cl.anatomix.config;

import java.security.Principal;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.AuditorAware;
import org.springframework.data.mongodb.repository.config.EnableMongoRepositories;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

/**
 * Configuración de integración documental con MongoDB y resolución del actor autenticado para
 * auditoría Spring Data ({@link AuditorAware}).
 *
 * <p>Aísla el escaneo de repositorios MongoDB exclusivamente al paquete
 * {@code cl.anatomix.repository.mongo} para evitar conflictos con los repositorios JPA de
 * PostgreSQL en la persistencia políglota de ANATOMIX.
 */
@Configuration(proxyBeanMethods = false)
@EnableMongoRepositories(basePackages = "cl.anatomix.repository.mongo")
public class ConfiguracionMongo {

    @Bean
    AuditorAware<UUID> auditorActual() {
        return () -> {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth == null || !auth.isAuthenticated() || "anonymousUser".equals(auth.getPrincipal())) {
                return Optional.empty();
            }
            try {
                return Optional.of(UUID.fromString(Optional.ofNullable(auth.getName())
                        .orElseGet(() -> auth instanceof Principal p ? p.getName() : "")));
            } catch (IllegalArgumentException ex) {
                return Optional.empty();
            }
        };
    }
}
