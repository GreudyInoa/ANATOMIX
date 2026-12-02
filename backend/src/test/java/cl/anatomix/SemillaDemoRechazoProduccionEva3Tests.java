package cl.anatomix;

import cl.anatomix.service.SemillaDemoService;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles({"demo", "prod"})
@TestPropertySource(properties = {
        "anatomix.demo.seed-habilitada=SI",
        "anatomix.origen=https://anatomix.example",
        "spring.data.mongodb.uri=mongodb://127.0.0.1:59999/anatomix_demo?connectTimeoutMS=250&serverSelectionTimeoutMS=250",
        "anatomix.papelera.scheduler-habilitado=false"
})
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class SemillaDemoRechazoProduccionEva3Tests {

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:17.12-alpine")
            .withDatabaseName("anatomix_demo")
            .withUsername("anatomix_app")
            .withPassword(UUID.randomUUID().toString())
            .withLabel("cl.anatomix.proyecto", "ANATOMIX")
            .withLabel("cl.anatomix.uso", "pruebas-demo-prod");

    @DynamicPropertySource
    static void configurarBase(DynamicPropertyRegistry registro) {
        registro.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registro.add("spring.datasource.username", POSTGRES::getUsername);
        registro.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Autowired
    SemillaDemoService semillaDemoService;

    @Autowired
    JdbcTemplate sql;

    @Test
    void rechazaInicializacionBajoPerfilProdInclusoConPerfilDemoYBanderaActivos() {
        SemillaDemoService.CredencialesDemo claves = new SemillaDemoService.CredencialesDemo(
                "Clave-" + UUID.randomUUID(),
                "Clave-" + UUID.randomUUID(),
                "Clave-" + UUID.randomUUID(),
                "Clave-" + UUID.randomUUID(),
                "Clave-" + UUID.randomUUID());

        assertThatThrownBy(() -> semillaDemoService.inicializar(claves))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("prod");

        Long usuarios = sql.queryForObject("select count(*) from usuario", Long.class);
        assertThat(usuarios).isZero();
    }
}
