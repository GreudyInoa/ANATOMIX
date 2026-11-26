package cl.anatomix;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
abstract class PruebasHttp extends PostgresDePrueba {
    @LocalServerPort
    int puerto;

    @Autowired
    ObjectMapper mapper;

    @Autowired
    JdbcTemplate sql;

    NavegadorDePrueba navegador() {
        return new NavegadorDePrueba(puerto, mapper);
    }

    record Cuenta(UUID id, String email, String password, NavegadorDePrueba sesion) {}

    static String correoNuevo() {
        return UUID.randomUUID() + "@example.invalid";
    }

    Cuenta registrar() throws Exception {
        String email = correoNuevo();
        String password = UUID.randomUUID().toString();
        var cliente = navegador();
        cliente.renovarCsrf();
        var respuesta = cliente.post("/api/auth/registro", Map.of(
                "nombre", "Estudiante de prueba", "email", email, "password", password));
        UUID id = UUID.fromString(cliente.json(respuesta, 201).required("usuarioId").asText());
        return new Cuenta(id, email, password, cliente);
    }

    void autenticar(Cuenta cuenta) throws Exception {
        var cliente = cuenta.sesion();
        cliente.renovarCsrf();
        cliente.json(cliente.post("/api/auth/login",
                Map.of("email", cuenta.email(), "password", cuenta.password())), 200);
        cliente.renovarCsrf();
    }
}
