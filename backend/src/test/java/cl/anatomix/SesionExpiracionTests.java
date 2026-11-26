package cl.anatomix;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Comprueba la expiración real con un contexto aislado. La configuración normal
 * permanece en treinta minutos.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "server.servlet.session.timeout=1s")
class SesionExpiracionTests extends PruebasHttp {

    @Test
    void unaSesionInactivaExpiraConElTimeoutDelEntorno() throws Exception {
        Cuenta cuenta = registrar();
        autenticar(cuenta);

        Thread.sleep(Duration.ofSeconds(3));

        cuenta.sesion().problema(cuenta.sesion().get("/api/auth/me"), 401);
    }
}
