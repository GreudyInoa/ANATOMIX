package cl.anatomix;

import java.net.http.HttpRequest;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.web.servlet.context.ServletWebServerApplicationContext;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AutenticacionTests extends PruebasHttp {
    @Autowired
    PasswordEncoder encoder;

    @Autowired
    ServletWebServerApplicationContext servidor;

    @Test
    void registroNormalizaEmailCreaSoloEstudianteYGuardaBCrypt() throws Exception {
        var cliente = navegador();
        cliente.renovarCsrf();
        String email = correoNuevo();
        String password = UUID.randomUUID().toString();
        var datos = Map.of("nombre", "  Nombre sintético  ", "email", "  " + email.toUpperCase(java.util.Locale.ROOT)
                + "  ", "password", password);
        var salida = cliente.json(cliente.post("/api/auth/registro", datos), 201);
        var id = UUID.fromString(salida.required("usuarioId").asText());
        assertThat(salida.has("password") || salida.has("passwordHash")).isFalse();
        assertThat(sql.queryForObject("select email_normalizado from usuario where id=?", String.class, id))
                .isEqualTo(email);
        assertThat(sql.queryForObject("select nombre from usuario where id=?", String.class, id))
                .isEqualTo("Nombre sintético");
        String hash = sql.queryForObject("select password_hash from usuario where id=?", String.class, id);
        assertThat(hash != null && hash.startsWith("$2") && encoder.matches(password, hash)).isTrue();
        assertThat(sql.queryForList("select rol from usuario_rol where usuario_id=?", String.class, id))
                .containsExactly("ESTUDIANTE");
        assertThat(sql.queryForObject("select count(*) from perfil_estudiante where usuario_id=?", Integer.class, id))
                .isEqualTo(1);
        cliente.problema(cliente.get("/api/auth/me"), 401);
        cliente.problema(cliente.post("/api/auth/registro", Map.of("nombre", "Otro", "email", email,
                "password", password)), 409);
    }

    @Test
    void rechazaEntradasInvalidasYCamposDePrivilegio() throws Exception {
        var cliente = navegador();
        cliente.renovarCsrf();
        String password = UUID.randomUUID().toString();
        String email = correoNuevo();
        for (var datos : List.of(
                Map.of("nombre", " ", "email", email, "password", password),
                Map.of("nombre", "Prueba", "email", "correo-invalido", "password", password),
                Map.of("nombre", "Prueba", "email", email, "password", "breve"),
                Map.of("nombre", "Prueba", "email", email, "password", "ñ".repeat(37)),
                Map.of("nombre", "Prueba", "email", email, "password", password, "rol", "ADMIN"),
                Map.of("nombre", "Prueba", "email", email, "password", password, "authorities", "DOCENTE"))) {
            cliente.problema(cliente.post("/api/auth/registro", datos), 400);
        }
        assertThat(sql.queryForObject("select count(*) from usuario where email_normalizado=?", Integer.class, email))
                .isZero();
        var limite = Map.of("nombre", "Prueba", "email", email, "password", "ñ".repeat(36));
        cliente.json(cliente.post("/api/auth/registro", limite), 201);
    }

    @Test
    void postgresImpideCorreoDuplicadoYPerfilSinUsuario() throws Exception {
        Cuenta primera = registrar();
        Cuenta segunda = registrar();
        assertThatThrownBy(() -> sql.update("update usuario set email_normalizado=? where id=?",
                primera.email(), segunda.id())).isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> sql.update("insert into perfil_estudiante(usuario_id) values (?)",
                UUID.randomUUID())).isInstanceOf(DataIntegrityViolationException.class);
        assertThat(sql.queryForObject("select email_normalizado from usuario where id=?",
                String.class, segunda.id())).isEqualTo(segunda.email());
    }

    @Test
    void loginRotaSesionYCsrfYLogoutInvalidaLaCookieAnterior() throws Exception {
        Cuenta cuenta = registrar();
        var nuevo = navegador();
        var csrf = nuevo.renovarCsrf();
        String cookie = csrf.headers().firstValue("Set-Cookie").orElseThrow();
        var atributos = java.util.Arrays.stream(cookie.split(";")).skip(1)
                .map(String::trim).map(s -> s.toLowerCase(java.util.Locale.ROOT)).toList();
        assertThat(cookie.startsWith("JSESSIONID=")).isTrue();
        assertThat(atributos).contains("httponly", "path=/", "samesite=lax").doesNotContain("secure");
        String sesionAnterior = nuevo.idSesion();
        var login = nuevo.json(nuevo.post("/api/auth/login",
                Map.of("email", cuenta.email(), "password", cuenta.password())), 200);
        assertThat(login.path("destino").asText()).isEqualTo("/catalogo");
        String sesionActual = nuevo.idSesion();
        assertThat(sesionActual.equals(sesionAnterior)).isFalse();
        var datos = nuevo.json(nuevo.get("/api/auth/me"), 200);
        assertThat(datos.path("usuarioId").asText()).isEqualTo(cuenta.id().toString());
        assertThat(datos.has("destino")).isFalse();
        assertThat(mapper.convertValue(datos.required("capacidades"), String[].class)).containsExactly("ESTUDIANTE");
        nuevo.problema(nuevo.post("/api/auth/logout", Map.of()), 403);
        nuevo.renovarCsrf();
        var logout = nuevo.post("/api/auth/logout", Map.of());
        assertThat(logout.statusCode()).isEqualTo(204);
        assertThat(logout.body()).isEmpty();
        assertThat(logout.headers().allValues("Set-Cookie").stream().anyMatch(
                valor -> valor.startsWith("JSESSIONID=") && valor.toLowerCase(java.util.Locale.ROOT)
                        .contains("max-age=0"))).isTrue();
        nuevo.problema(nuevo.get("/api/auth/me"), 401);
        var repeticion = navegador();
        repeticion.problema(repeticion.enviar(repeticion.peticion("/api/auth/me")
                .header("Cookie", "JSESSIONID=" + sesionActual).GET()), 401);
        nuevo.problema(nuevo.post("/api/auth/login",
                Map.of("email", cuenta.email(), "password", cuenta.password())), 403);
        assertThat(servidor.getServletContext().getSessionTimeout()).isEqualTo(30);
    }

    @Test
    void rechazaCsrfAusenteOInvalidoInclusoEnRegistroYLogin() throws Exception {
        var cliente = navegador();
        for (String ruta : List.of("/api/auth/registro", "/api/auth/login", "/api/auth/logout")) {
            cliente.problema(cliente.post(ruta, Map.of()), 403);
        }
        var csrf = cliente.json(cliente.renovarCsrf(), 200);
        var invalida = cliente.peticion("/api/auth/login").header(csrf.required("headerName").asText(), "invalido")
                .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString("{}"));
        cliente.problema(cliente.enviar(invalida), 403);
    }

    @Test
    void errorDeLoginEsIndistinguibleYElBloqueoInvalidaSesionActiva() throws Exception {
        Cuenta cuenta = registrar();
        var cliente = cuenta.sesion();
        var desconocida = cliente.problema(cliente.post("/api/auth/login",
                Map.of("email", correoNuevo(), "password", cuenta.password())), 401);
        var incorrecta = cliente.problema(cliente.post("/api/auth/login",
                Map.of("email", cuenta.email(), "password", UUID.randomUUID().toString())), 401);
        assertThat(desconocida.required("detail")).isEqualTo(incorrecta.required("detail"));
        autenticar(cuenta);
        sql.update("update usuario set estado='BLOQUEADO' where id=?", cuenta.id());
        cliente.problema(cliente.get("/api/auth/me"), 401);
        cliente.renovarCsrf();
        var bloqueada = cliente.problema(cliente.post("/api/auth/login",
                Map.of("email", cuenta.email(), "password", cuenta.password())), 401);
        assertThat(bloqueada.required("detail")).isEqualTo(incorrecta.required("detail"));
    }

    @Test
    void permiteUnSoloDestinoInternoDelContratoPorLogin() throws Exception {
        Cuenta cuenta = registrar();
        var cliente = cuenta.sesion();
        UUID cursoId = UUID.randomUUID();
        for (String ruta : List.of("https://externo.example.invalid/", "//externo.example.invalid",
                "/catalogo?otro=1", "/api/admin/solicitudes-docente",
                "/cursos/" + cursoId + "/materiales",
                "/cursos/" + cursoId + "/fichas",
                "/cursos/" + cursoId + "/exploracion")) {
            cliente.problema(cliente.post("/api/auth/login", Map.of("email", cuenta.email(),
                    "password", cuenta.password(), "retorno", ruta)), 400);
            cliente.problema(cliente.get("/api/auth/me"), 401);
        }
        String actividad = "/actividades/" + UUID.randomUUID();
        for (String ruta : List.of(
                "/perfil",
                "/explorador/ojo",
                actividad,
                "/cursos/" + cursoId,
                "/cursos/" + cursoId + "/practica",
                "/cursos/" + cursoId + "/examen")) {
            var login = cliente.json(cliente.post("/api/auth/login", Map.of("email", cuenta.email(),
                    "password", cuenta.password(), "retorno", ruta)), 200);
            assertThat(login.required("destino").asText()).isEqualTo(ruta);
            assertThat(cliente.json(cliente.get("/api/auth/me"), 200).has("destino")).isFalse();
            cliente.renovarCsrf();
            assertThat(cliente.post("/api/auth/logout", Map.of()).statusCode()).isEqualTo(204);
            cliente.renovarCsrf();
        }
        assertThat(cliente.json(cliente.post("/api/auth/login", Map.of("email", cuenta.email(),
                "password", cuenta.password())), 200).required("destino").asText()).isEqualTo("/catalogo");
    }

    @Test
    void origenPermitidoSeDevuelveExplicitoConCredenciales() throws Exception {
        var cliente = navegador();
        var permitido = cliente.enviar(cliente.peticion("/api/auth/me").header("Origin", "http://localhost:5173")
                .header("Access-Control-Request-Method", "GET")
                .method("OPTIONS", HttpRequest.BodyPublishers.noBody()));
        assertThat(permitido.statusCode()).isBetween(200, 299);
        assertThat(permitido.headers().firstValue("Access-Control-Allow-Origin")).contains("http://localhost:5173");
        assertThat(permitido.headers().firstValue("Access-Control-Allow-Credentials")).contains("true");
        var denegado = cliente.enviar(cliente.peticion("/api/auth/csrf")
                .header("Origin", "https://externo.example.invalid").GET());
        assertThat(denegado.statusCode()).isEqualTo(403);
        assertThat(denegado.headers().firstValue("Access-Control-Allow-Origin")).isEmpty();
    }

    @Test
    void perfilPropioActualizaNombreYCorreoSinAlterarRoles() throws Exception {
        Cuenta cuenta = registrar();
        autenticar(cuenta);
        String nuevoCorreo = correoNuevo();
        var perfil = cuenta.sesion().json(cuenta.sesion().cambiar("PUT", "/api/me",
                Map.of("nombre", "  Nombre actualizado  ", "email", nuevoCorreo.toUpperCase(java.util.Locale.ROOT))), 200);
        assertThat(perfil.required("usuarioId").asText()).isEqualTo(cuenta.id().toString());
        assertThat(perfil.required("nombre").asText()).isEqualTo("Nombre actualizado");
        assertThat(perfil.required("email").asText()).isEqualTo(nuevoCorreo);
        assertThat(mapper.convertValue(perfil.required("capacidades"), String[].class)).containsExactly("ESTUDIANTE");
        assertThat(cuenta.sesion().json(cuenta.sesion().get("/api/auth/me"), 200).required("nombre").asText())
                .isEqualTo("Nombre actualizado");
    }

    @Test
    void cambioDePasswordExigeActualYConservaSesionActual() throws Exception {
        Cuenta cuenta = registrar();
        autenticar(cuenta);
        String nueva = UUID.randomUUID().toString();
        cuenta.sesion().problema(cuenta.sesion().cambiar("PATCH", "/api/me/password",
                Map.of("passwordActual", "incorrecta-segura", "passwordNueva", nueva)), 400);
        assertThat(cuenta.sesion().cambiar("PATCH", "/api/me/password",
                Map.of("passwordActual", cuenta.password(), "passwordNueva", nueva)).statusCode()).isEqualTo(204);
        assertThat(cuenta.sesion().json(cuenta.sesion().get("/api/auth/me"), 200).required("usuarioId").asText())
                .isEqualTo(cuenta.id().toString());
        var otro = navegador();
        otro.renovarCsrf();
        otro.problema(otro.post("/api/auth/login", Map.of("email", cuenta.email(), "password", cuenta.password())), 401);
        assertThat(otro.json(otro.post("/api/auth/login", Map.of("email", cuenta.email(), "password", nueva)), 200)
                .required("usuarioId").asText()).isEqualTo(cuenta.id().toString());
    }
}
