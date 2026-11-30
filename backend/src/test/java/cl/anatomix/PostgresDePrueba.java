package cl.anatomix;

import java.util.UUID;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** Base aislada por clase. Flyway y Hibernate usan el mismo esquema que la aplicación. */
@Testcontainers
@TestPropertySource(properties = "spring.data.mongodb.uri=mongodb://127.0.0.1:59999/anatomix_prueba?connectTimeoutMS=250&serverSelectionTimeoutMS=250")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
abstract class PostgresDePrueba {
    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17.12-alpine")
            .withDatabaseName("anatomix_prueba")
            .withUsername("anatomix_prueba")
            .withPassword(UUID.randomUUID().toString())
            .withLabel("cl.anatomix.proyecto", "ANATOMIX")
            .withLabel("cl.anatomix.uso", "pruebas-i12");

    @DynamicPropertySource
    static void configurarBase(DynamicPropertyRegistry registro) {
        registro.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registro.add("spring.datasource.username", POSTGRES::getUsername);
        registro.add("spring.datasource.password", POSTGRES::getPassword);
    }
}
