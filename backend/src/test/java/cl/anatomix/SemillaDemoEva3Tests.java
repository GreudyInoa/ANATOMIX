package cl.anatomix;

import cl.anatomix.config.PapeleraD18Properties;
import cl.anatomix.dto.ApunteIn;
import cl.anatomix.repository.mongo.EventoExploracionRepository;
import cl.anatomix.service.ApuntePersonalService;
import cl.anatomix.service.IdentidadService;
import cl.anatomix.service.SemillaDemoService;
import cl.anatomix.service.impl.SemillaDemoServiceImpl;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.MongoDBContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("demo")
@TestPropertySource(properties = {
        "anatomix.demo.seed-habilitada=SI",
        "anatomix.papelera.purga-habilitada=false",
        "anatomix.papelera.scheduler-habilitado=false"
})
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class SemillaDemoEva3Tests {

    @Container
    static final PostgreSQLContainer<?> POSTGRES_DEMO = new PostgreSQLContainer<>("postgres:17.12-alpine")
            .withDatabaseName("anatomix_demo")
            .withUsername("anatomix_app")
            .withPassword(UUID.randomUUID().toString())
            .withLabel("cl.anatomix.proyecto", "ANATOMIX")
            .withLabel("cl.anatomix.uso", "pruebas-demo-sql");

    @Container
    static final MongoDBContainer MONGO_DEMO = new MongoDBContainer("mongo:8.0")
            .withLabel("cl.anatomix.proyecto", "ANATOMIX")
            .withLabel("cl.anatomix.uso", "pruebas-demo-mongo");

    @DynamicPropertySource
    static void configurarEntornoDemoAislado(DynamicPropertyRegistry registro) {
        registro.add("spring.datasource.url", POSTGRES_DEMO::getJdbcUrl);
        registro.add("spring.datasource.username", POSTGRES_DEMO::getUsername);
        registro.add("spring.datasource.password", POSTGRES_DEMO::getPassword);
        registro.add("spring.data.mongodb.uri",
                () -> MONGO_DEMO.getConnectionString()
                        + "/anatomix_demo?connectTimeoutMS=500&socketTimeoutMS=1000&serverSelectionTimeoutMS=1000");
    }

    @LocalServerPort
    int puerto;

    @Autowired
    SemillaDemoService semillaDemoService;

    @Autowired
    IdentidadService identidadService;

    @Autowired
    ApuntePersonalService apuntePersonalService;

    @Autowired
    PapeleraD18Properties propiedadesPapelera;

    @Autowired
    JdbcTemplate sql;

    @Autowired
    EventoExploracionRepository eventosMongo;

    @Autowired
    ObjectMapper mapper;

    @Test
    void inicializacionIdempotenciaConservacionAislamientoYPermisosPorRol() throws Exception {
        // Dato preexistente previo a la inicialización demo para verificar preservación sin sobrescritura.
        String claveExistente = claveAleatoria("Pre-");
        String emailExistente = "usuario.previo@ejemplo.cl";
        UUID existenteId = identidadService.registrar("Usuario Preexistente", emailExistente, claveExistente);
        var apuntePrevio = apuntePersonalService.crear(
                existenteId,
                new ApunteIn("Apunte preexistente conservado", "<p>Contenido previo intacto.</p>", null, null, null));

        SemillaDemoService.CredencialesDemo clavesIniciales = new SemillaDemoService.CredencialesDemo(
                claveAleatoria("Adm-"),
                claveAleatoria("Doc-"),
                claveAleatoria("Es1-"),
                claveAleatoria("Es2-"),
                claveAleatoria("Sol-"));

        assertThat(clavesIniciales.toString()).doesNotContain(clavesIniciales.passwordAdmin());
        assertThat(propiedadesPapelera.isPurgaHabilitada()).isFalse();

        // 1. Primera ejecución sobre base demo aislada.
        var primera = semillaDemoService.inicializar(clavesIniciales);
        assertThat(primera.baseDatosSql()).isEqualTo("anatomix_demo");
        assertThat(primera.baseDatosMongo()).isEqualTo("anatomix_demo");
        assertThat(primera.mongoDisponible()).isTrue();
        assertThat(primera.eventosMongoRegistrados()).isEqualTo(3);
        assertThat(primera.cuentas()).hasSize(5);
        assertThat(primera.cuentas()).allSatisfy(c -> assertThat(c.creada()).isTrue());
        assertThat(primera.codigoInvitacionCursoPublicado()).isNotBlank();
        assertThat(primera.recursosCreados()).isGreaterThanOrEqualTo(15);

        long totalUsuariosTrasPrimera = contar("usuario");
        long totalCursosTrasPrimera = contar("curso");
        long totalRecursosTrasPrimera = contar("recurso_educativo");
        long totalApuntesTrasPrimera = contar("apunte_personal");
        long totalIntentosTrasPrimera = contar("intento_actividad");
        long totalPracticasUnifTrasPrimera = contar("intento_practica_curso");
        long totalMongoTrasPrimera = eventosMongo.count();
        assertThat(totalUsuariosTrasPrimera).isEqualTo(6);
        assertThat(totalCursosTrasPrimera).isEqualTo(3);
        assertThat(totalMongoTrasPrimera).isEqualTo(3);

        // 2. Segunda ejecución (idempotencia + no sobrescritura de contraseñas ni datos existentes).
        SemillaDemoService.CredencialesDemo clavesDistintas = new SemillaDemoService.CredencialesDemo(
                claveAleatoria("NewAdm-"),
                claveAleatoria("NewDoc-"),
                claveAleatoria("NewEs1-"),
                claveAleatoria("NewEs2-"),
                claveAleatoria("NewSol-"));
        var segunda = semillaDemoService.inicializar(clavesDistintas);
        assertThat(segunda.recursosCreados()).isZero();
        assertThat(segunda.eventosMongoRegistrados()).isZero();
        assertThat(segunda.cuentas()).allSatisfy(c -> assertThat(c.creada()).isFalse());
        assertThat(segunda.codigoInvitacionCursoPublicado()).isEqualTo(primera.codigoInvitacionCursoPublicado());
        assertThat(contar("usuario")).isEqualTo(totalUsuariosTrasPrimera);
        assertThat(contar("curso")).isEqualTo(totalCursosTrasPrimera);
        assertThat(contar("recurso_educativo")).isEqualTo(totalRecursosTrasPrimera);
        assertThat(contar("apunte_personal")).isEqualTo(totalApuntesTrasPrimera);
        assertThat(contar("intento_actividad")).isEqualTo(totalIntentosTrasPrimera);
        assertThat(contar("intento_practica_curso")).isEqualTo(totalPracticasUnifTrasPrimera);
        assertThat(eventosMongo.count()).isEqualTo(totalMongoTrasPrimera);

        // 3. Conservación intacta del usuario y apunte preexistentes.
        NavegadorDePrueba previoNav = autenticar(emailExistente, claveExistente);
        JsonNode apuntePrevioOut = previoNav.json(previoNav.get("/api/me/apuntes/" + apuntePrevio.id()), 200);
        assertThat(apuntePrevioOut.required("titulo").asText()).isEqualTo("Apunte preexistente conservado");

        // 4. Acceso anónimo bloqueado (401) en recursos protegidos y Swagger UI.
        NavegadorDePrueba anonimo = navegador();
        anonimo.problema(anonimo.get("/api/admin/resumen"), 401);
        anonimo.problema(anonimo.get("/api/docente/cursos"), 401);
        anonimo.problema(anonimo.get("/api/me/apuntes"), 401);
        anonimo.problema(anonimo.get("/api/modelos/ojo/manifest"), 401);
        anonimo.problema(anonimo.get("/swagger-ui/index.html"), 401);

        // 5. Contraseñas nuevas no sobrescribieron las originales.
        NavegadorDePrueba intentoInvalido = navegador();
        intentoInvalido.renovarCsrf();
        intentoInvalido.problema(intentoInvalido.post("/api/auth/login", Map.of(
                "email", SemillaDemoService.EMAIL_ADMIN,
                "password", clavesDistintas.passwordAdmin())), 401);

        // 6. Perfil ADMIN: panel, solicitudes (pendiente y aprobada), comprobante PNG real, auditoría real y Swagger UI.
        NavegadorDePrueba admin = autenticar(SemillaDemoService.EMAIL_ADMIN, clavesIniciales.passwordAdmin());
        JsonNode resumenAdmin = admin.json(admin.get("/api/admin/resumen"), 200);
        assertThat(resumenAdmin.required("solicitudesPendientes").asLong()).isEqualTo(1);
        assertThat(resumenAdmin.required("solicitudesAprobadas").asLong()).isEqualTo(1);
        assertThat(resumenAdmin.required("actividadesGeneralesPublicadas").asLong()).isEqualTo(1);
        assertThat(resumenAdmin.required("videosPublicados").asLong()).isEqualTo(1);
        assertThat(resumenAdmin.required("actividadReciente").size()).isGreaterThanOrEqualTo(3);

        JsonNode solicitudesPend = admin.json(admin.get("/api/admin/solicitudes-docente?estado=PENDIENTE"), 200);
        assertThat(solicitudesPend.required("items").size()).isEqualTo(1);
        String solicitudPendId = solicitudesPend.required("items").get(0).required("id").asText();
        HttpResponse<byte[]> docPng = admin.get("/api/admin/solicitudes-docente/" + solicitudPendId + "/documento");
        assertThat(docPng.statusCode()).isEqualTo(200);
        assertThat(docPng.body()).startsWith((byte) 0x89, (byte) 0x50, (byte) 0x4E, (byte) 0x47);

        assertThat(admin.get("/swagger-ui/index.html").statusCode()).isEqualTo(200);
        assertThat(admin.get("/v3/api-docs").statusCode()).isEqualTo(200);
        admin.problema(admin.get("/api/docente/cursos"), 403);

        // 7. Perfil DOCENTE: cursos (publicado, borrador, papelera), actividades, examen, fichas asignadas; sin acceso ADMIN.
        NavegadorDePrueba docente = autenticar(SemillaDemoService.EMAIL_DOCENTE, clavesIniciales.passwordDocente());
        JsonNode cursosDocente = docente.json(docente.get("/api/docente/cursos?size=20"), 200);
        assertThat(cursosDocente.required("totalElements").asLong()).isEqualTo(2);
        String cursoPubId = null;
        for (JsonNode item : cursosDocente.required("items")) {
            if (SemillaDemoServiceImpl.CURSO_PUBLICADO.equals(item.required("nombre").asText())) {
                cursoPubId = item.required("id").asText();
                assertThat(item.required("estado").asText()).isEqualTo("PUBLICADO");
                assertThat(item.required("cantidadInscritos").asLong()).isEqualTo(1);
            }
        }
        assertThat(cursoPubId).isNotNull();

        JsonNode papeleraDocente = docente.json(docente.get("/api/docente/cursos/papelera"), 200);
        assertThat(papeleraDocente.required("totalElements").asLong()).isEqualTo(1);
        assertThat(papeleraDocente.required("items").get(0).required("nombre").asText())
                .isEqualTo(SemillaDemoServiceImpl.CURSO_PAPELERA);

        JsonNode actividadesDocente = docente.json(docente.get("/api/docente/actividades?size=20"), 200);
        assertThat(actividadesDocente.required("totalElements").asLong()).isEqualTo(3);

        JsonNode examenDocente = docente.json(docente.get("/api/docente/cursos/" + cursoPubId + "/examen"), 200);
        assertThat(examenDocente.required("cantidadPreguntas").asInt()).isEqualTo(20);

        JsonNode participantes = docente.json(docente.get("/api/docente/cursos/" + cursoPubId + "/participantes"), 200);
        assertThat(participantes.required("items").size()).isEqualTo(1);
        String inscripcionEst1Id = participantes.required("items").get(0).required("inscripcionId").asText();

        JsonNode fichasActivas = docente.json(
                docente.get("/api/docente/estudiantes/" + inscripcionEst1Id + "/fichas"), 200);
        assertThat(fichasActivas.required("totalElements").asLong()).isEqualTo(2);
        JsonNode fichasPapelera = docente.json(
                docente.get("/api/docente/estudiantes/" + inscripcionEst1Id + "/fichas/papelera"), 200);
        assertThat(fichasPapelera.required("totalElements").asLong()).isEqualTo(1);

        docente.problema(docente.get("/api/admin/resumen"), 403);
        docente.problema(docente.get("/swagger-ui/index.html"), 403);

        // 8. Perfil ESTUDIANTE 1: curso inscrito, práctica unificada, examen aprobado, ficha publicada, apuntes propios.
        NavegadorDePrueba est1 = autenticar(SemillaDemoService.EMAIL_ESTUDIANTE_1, clavesIniciales.passwordEstudiante1());
        JsonNode inscripcionesEst1 = est1.json(est1.get("/api/me/inscripciones"), 200);
        assertThat(inscripcionesEst1.required("totalElements").asLong()).isEqualTo(1);

        JsonNode practicaEst1 = est1.json(est1.get("/api/me/cursos/" + cursoPubId + "/practica/resumen"), 200);
        assertThat(practicaEst1.required("totalPreguntas").asInt()).isEqualTo(3);
        assertThat(practicaEst1.required("cantidadIntentos").asInt()).isEqualTo(1);

        JsonNode examenEst1 = est1.json(est1.get("/api/me/cursos/" + cursoPubId + "/examen/resumen"), 200);
        assertThat(examenEst1.required("estadoReal").asText()).isEqualTo("APROBADO");
        assertThat(examenEst1.required("intentosUtilizados").asInt()).isEqualTo(1);
        assertThat(examenEst1.required("intentosRestantes").asInt()).isEqualTo(1);

        JsonNode fichasEst1 = est1.json(est1.get("/api/me/cursos/" + cursoPubId + "/fichas"), 200);
        assertThat(fichasEst1.required("totalElements").asLong()).isEqualTo(1);
        String fichaPubEst1Id = fichasEst1.required("items").get(0).required("id").asText();

        JsonNode apuntesEst1 = est1.json(est1.get("/api/me/apuntes?size=20"), 200);
        assertThat(apuntesEst1.required("totalElements").asLong()).isEqualTo(2);
        String apunteEst1Id = apuntesEst1.required("items").get(0).required("id").asText();

        JsonNode apuntesPapeleraEst1 = est1.json(est1.get("/api/me/apuntes?eliminados=true"), 200);
        assertThat(apuntesPapeleraEst1.required("totalElements").asLong()).isEqualTo(1);

        est1.problema(est1.get("/api/docente/cursos"), 403);
        est1.problema(est1.get("/api/admin/resumen"), 403);
        est1.problema(est1.get("/swagger-ui/index.html"), 403);

        // 9. Perfil ESTUDIANTE 2: aislamiento estricto frente a curso privado, fichas y apuntes de Estudiante 1.
        NavegadorDePrueba est2 = autenticar(SemillaDemoService.EMAIL_ESTUDIANTE_2, clavesIniciales.passwordEstudiante2());
        JsonNode apuntesEst2 = est2.json(est2.get("/api/me/apuntes"), 200);
        assertThat(apuntesEst2.required("totalElements").asLong()).isEqualTo(1);
        String apunteEst2Id = apuntesEst2.required("items").get(0).required("id").asText();

        est2.problema(est2.get("/api/me/apuntes/" + apunteEst1Id), 403);
        est1.problema(est1.get("/api/me/apuntes/" + apunteEst2Id), 403);
        est2.problema(est2.get("/api/me/cursos/" + cursoPubId), 403);
        est2.problema(est2.get("/api/me/cursos/" + cursoPubId + "/fichas"), 403);
        est2.problema(est2.get("/api/me/cursos/" + cursoPubId + "/fichas/" + fichaPubEst1Id), 403);

        // 10. Perfil SOLICITANTE: solicitud docente pendiente, sin privilegios docentes ni administrativos.
        NavegadorDePrueba solicitante = autenticar(
                SemillaDemoService.EMAIL_SOLICITANTE, clavesIniciales.passwordSolicitante());
        JsonNode miSolicitud = solicitante.json(solicitante.get("/api/me/solicitud-docente"), 200);
        assertThat(miSolicitud.required("estado").asText()).isEqualTo("PENDIENTE");
        solicitante.problema(solicitante.get("/api/docente/cursos"), 403);
        solicitante.problema(solicitante.get("/api/admin/resumen"), 403);
    }

    @Test
    void plantillasYConfiguracionDemoNoContienenContrasenasHardcodeadas() throws Exception {
        Path envDemoEjemplo = Path.of("..", "infra", ".env.demo.example").normalize();
        assertThat(envDemoEjemplo).exists();
        List<String> lineasEnv = Files.readAllLines(envDemoEjemplo);
        for (String linea : lineasEnv) {
            String limpia = linea.trim();
            if (limpia.isEmpty() || limpia.startsWith("#")) {
                continue;
            }
            if (limpia.toUpperCase().contains("PASSWORD")) {
                assertThat(limpia).endsWith("=");
            }
        }

        Path demoProps = Path.of("src", "main", "resources", "application-demo.properties");
        assertThat(demoProps).exists();
        String contenidoProps = Files.readString(demoProps);
        assertThat(contenidoProps).contains("spring.datasource.password=${ANATOMIX_DEMO_DB_PASSWORD}");
        assertThat(contenidoProps).contains("anatomix.papelera.purga-habilitada=${ANATOMIX_PAPELERA_PURGA_HABILITADA:true}");
        assertThat(contenidoProps).contains("anatomix.demo.seed-habilitada=${ANATOMIX_DEMO_SEED_HABILITADA:false}");
    }

    private NavegadorDePrueba navegador() {
        return new NavegadorDePrueba(puerto, mapper);
    }

    private NavegadorDePrueba autenticar(String email, String password) throws Exception {
        NavegadorDePrueba nav = navegador();
        nav.renovarCsrf();
        nav.json(nav.post("/api/auth/login", Map.of("email", email, "password", password)), 200);
        nav.renovarCsrf();
        return nav;
    }

    private long contar(String tabla) {
        Long total = sql.queryForObject("select count(*) from " + tabla, Long.class);
        return total == null ? 0L : total;
    }

    private static String claveAleatoria(String prefijo) {
        return prefijo + UUID.randomUUID().toString().replace("-", "").substring(0, 14) + "!";
    }
}
