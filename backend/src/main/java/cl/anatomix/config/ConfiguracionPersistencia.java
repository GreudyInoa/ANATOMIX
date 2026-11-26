package cl.anatomix.config;

import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

@Configuration(proxyBeanMethods = false)
class ConfiguracionPersistencia {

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
