package cl.anatomix.config;

import java.time.Clock;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.FilterType;
import org.springframework.core.env.Environment;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

@Configuration(proxyBeanMethods = false)
@EnableJpaAuditing
@EnableJpaRepositories(
        basePackages = "cl.anatomix.repository",
        excludeFilters = @ComponentScan.Filter(
                type = FilterType.REGEX,
                pattern = "cl\\.anatomix\\.repository\\.mongo\\..*"))
class ConfiguracionPersistencia {

    @Bean
    @ConditionalOnMissingBean
    Clock relojSistema() {
        return Clock.systemUTC();
    }

    /** Detecta configuración incompleta antes de iniciar Flyway o abrir conexiones. */
    @Bean
    static BeanFactoryPostProcessor verificarClaveDeConexion(Environment entorno) {
        return factory -> {
            String clave;
            try {
                clave = entorno.getRequiredProperty("spring.datasource.password");
            } catch (IllegalArgumentException ex) {
                throw new IllegalStateException("Falta configurar ANATOMIX_DB_PASSWORD.");
            }
            if (clave.isBlank()) {
                throw new IllegalStateException("Falta configurar ANATOMIX_DB_PASSWORD.");
            }
        };
    }
}
