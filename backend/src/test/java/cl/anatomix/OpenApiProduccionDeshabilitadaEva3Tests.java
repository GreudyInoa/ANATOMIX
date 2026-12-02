package cl.anatomix;

import cl.anatomix.service.ProvisionAdminService;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.env.Environment;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("prod")
@TestPropertySource(properties = {
        "anatomix.origen=http://localhost:5173",
        "server.servlet.session.cookie.secure=false"
})
class OpenApiProduccionDeshabilitadaEva3Tests extends PostgresDePrueba {
    private static final String ADMIN_EMAIL = UUID.randomUUID() + "@example.invalid";
    private static final String ADMIN_PASSWORD = UUID.randomUUID().toString();

    @LocalServerPort
    private int puerto;

    @Autowired
    private ObjectMapper mapper;

    @Autowired
    private Environment entorno;

    @BeforeAll
    static void provisionInicial(@Autowired ProvisionAdminService provision) {
        provision.provisionar(ADMIN_EMAIL, ADMIN_PASSWORD);
    }

    @Test
    void perfilProduccionDeshabilitaOpenApiYSwaggerUiPorDefecto() throws Exception {
        assertThat(entorno.getProperty("springdoc.api-docs.enabled", Boolean.class)).isFalse();
        assertThat(entorno.getProperty("springdoc.swagger-ui.enabled", Boolean.class)).isFalse();

        var anonimo = new NavegadorDePrueba(puerto, mapper);
        anonimo.problema(anonimo.get("/v3/api-docs"), 401);
        anonimo.problema(anonimo.get("/swagger-ui/index.html"), 401);

        var admin = new NavegadorDePrueba(puerto, mapper);
        admin.renovarCsrf();
        admin.json(admin.post("/api/auth/login", Map.of("email", ADMIN_EMAIL, "password", ADMIN_PASSWORD)), 200);
        admin.renovarCsrf();

        for (String ruta : List.of("/v3/api-docs", "/v3/api-docs/swagger-config",
                "/swagger-ui.html", "/swagger-ui/index.html")) {
            var problema = admin.problema(admin.get(ruta), 404);
            assertThat(problema.path("code").asText()).isEqualTo("RECURSO_NO_ENCONTRADO");
        }
    }
}
