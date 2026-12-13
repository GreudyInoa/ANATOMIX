package cl.anatomix;

import cl.anatomix.dto.ActividadIn;
import cl.anatomix.dto.ApunteIn;
import cl.anatomix.dto.AsociarPracticasIn;
import cl.anatomix.dto.CursoIn;
import cl.anatomix.dto.ExamenConfigIn;
import cl.anatomix.dto.FichaAsignadaDtos;
import cl.anatomix.dto.PreguntaMotorIn;
import cl.anatomix.dto.SolicitudDocenteIn;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.EstadoSolicitud;
import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.TipoPregunta;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.InscripcionCursoRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.service.ActividadService;
import cl.anatomix.service.AdminActividadService;
import cl.anatomix.service.ApuntePersonalService;
import cl.anatomix.service.CursoService;
import cl.anatomix.service.EvaluacionIntentoService;
import cl.anatomix.service.ExamenCursoService;
import cl.anatomix.service.FichaAsignadaService;
import cl.anatomix.service.IdentidadService;
import cl.anatomix.service.PracticaCursoService;
import cl.anatomix.service.PracticaUnificadaService;
import cl.anatomix.service.ProvisionAdminService;
import cl.anatomix.service.SemillaDemoService;
import cl.anatomix.service.SolicitudDocenteService;
import cl.anatomix.service.impl.SemillaDemoServiceImpl;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("demo")
@TestPropertySource(properties = {
        "anatomix.demo.seed-habilitada=SI",
        "spring.data.mongodb.uri=mongodb://127.0.0.1:59999/anatomix_demo?connectTimeoutMS=250&serverSelectionTimeoutMS=250",
        "anatomix.papelera.purga-habilitada=false",
        "anatomix.papelera.scheduler-habilitado=false"
})
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class SemillaDemoRecuperacionParcialEva3Tests {

    @Container
    static final PostgreSQLContainer<?> POSTGRES_DEMO = new PostgreSQLContainer<>("postgres:17.12-alpine")
            .withDatabaseName("anatomix_demo")
            .withUsername("anatomix_app")
            .withPassword(UUID.randomUUID().toString())
            .withLabel("cl.anatomix.proyecto", "ANATOMIX")
            .withLabel("cl.anatomix.uso", "pruebas-demo-parcial");

    @DynamicPropertySource
    static void configurarBase(DynamicPropertyRegistry registro) {
        registro.add("spring.datasource.url", POSTGRES_DEMO::getJdbcUrl);
        registro.add("spring.datasource.username", POSTGRES_DEMO::getUsername);
        registro.add("spring.datasource.password", POSTGRES_DEMO::getPassword);
    }

    @Autowired SemillaDemoService semillaDemoService;
    @Autowired ProvisionAdminService provisionAdminService;
    @Autowired IdentidadService identidadService;
    @Autowired SolicitudDocenteService solicitudDocenteService;
    @Autowired CursoService cursoService;
    @Autowired ActividadService actividadService;
    @Autowired PracticaCursoService practicaCursoService;
    @Autowired ExamenCursoService examenCursoService;
    @Autowired AdminActividadService adminActividadService;
    @Autowired ApuntePersonalService apuntePersonalService;
    @Autowired FichaAsignadaService fichaAsignadaService;
    @Autowired PracticaUnificadaService practicaUnificadaService;
    @Autowired EvaluacionIntentoService evaluacionIntentoService;
    @Autowired ModeloAnatomicoRepository modelos;
    @Autowired EstructuraAnatomicaRepository estructurasRepo;
    @Autowired InscripcionCursoRepository inscripciones;
    @Autowired JdbcTemplate sql;

    @Test
    void recuperaInicializacionParcialInterrumpidaSinDuplicarSobrescribirNiDejarEstadosInconsistentes() throws Exception {
        SemillaDemoService.CredencialesDemo claves = new SemillaDemoService.CredencialesDemo(
                claveAleatoria("AdmP-"),
                claveAleatoria("DocP-"),
                claveAleatoria("Es1P-"),
                claveAleatoria("Es2P-"),
                claveAleatoria("SolP-"));

        ModeloAnatomico modelo = modelos.findByUnidadIdOrderByVersionActivoDesc(Actividad.OJO_ID).getFirst();
        Map<String, UUID> porMesh = new LinkedHashMap<>();
        for (EstructuraAnatomica e : estructurasRepo.findByModeloIdOrderByOrdenAsc(modelo.getId())) {
            porMesh.put(e.getMeshKey(), e.getId());
        }

        // Fase A: simular interrupción a mitad de creación de cuentas, cursos, actividades, examen y apuntes.
        UUID adminId = provisionAdminService.provisionar(SemillaDemoService.EMAIL_ADMIN, claves.passwordAdmin());
        UUID docenteId = identidadService.registrar(
                "Camila Rojas (Demo Docente)", SemillaDemoService.EMAIL_DOCENTE, claves.passwordDocente());
        var solDoc = ejecutarComo(docenteId, List.of("ESTUDIANTE"), () ->
                solicitudDocenteService.presentar(
                        docenteId,
                        new SolicitudDocenteIn(
                                "Liceo Demostrativo ANATOMIX (Demo)",
                                "Solicitud previa antes de interrupción simulada.",
                                "docente.institucional@demo.anatomix.cl"),
                        pngMinimo()));
        ejecutarComo(adminId, List.of("ADMIN"), () ->
                solicitudDocenteService.decidir(adminId, solDoc.id(), EstadoSolicitud.APROBADA, "Aprobada previa"));

        UUID est1Id = identidadService.registrar(
                "Mateo Silva (Demo Estudiante 1)", SemillaDemoService.EMAIL_ESTUDIANTE_1, claves.passwordEstudiante1());

        // Curso publicado quedado a medias en BORRADOR y curso papelera quedado activo en BORRADOR.
        var cursoPubBorrador = cursoService.crear(docenteId, new CursoIn(
                SemillaDemoServiceImpl.CURSO_PUBLICADO,
                "Curso interrumpido antes de publicar.",
                6,
                List.of(new CursoIn.SeleccionAnatomica(
                        modelo.getId(),
                        List.of(
                                porMesh.get("esclerotica"),
                                porMesh.get("cornea"),
                                porMesh.get("iris"),
                                porMesh.get("cristalino"),
                                porMesh.get("retina"),
                                porMesh.get("coroides"),
                                porMesh.get("nervio_optico")))),
                0L));
        cursoService.crear(docenteId, new CursoIn(
                SemillaDemoServiceImpl.CURSO_PAPELERA,
                "Curso interrumpido antes de enviarse a papelera.",
                2,
                List.of(new CursoIn.SeleccionAnatomica(modelo.getId(), List.of(porMesh.get("cornea")))),
                0L));

        // Actividad docente QUIZ creada pero sin publicar, asociada al curso borrador.
        var actQuizCreada = actividadService.crear(docenteId, new ActividadIn(
                SemillaDemoServiceImpl.ACT_DOCENTE_QUIZ,
                "Actividad interrumpida en borrador.",
                Actividad.PRACTICA_QUIZ,
                modelo.getId(),
                List.of(porMesh.get("cornea")),
                0L,
                List.of(new ActividadIn.PreguntaIn(
                        TipoPregunta.ALTERNATIVAS.name(),
                        "¿Qué estructura transparente ubicada en la parte anterior del ojo realiza la mayor parte de la refracción inicial de la luz?",
                        "Explicación educativa.",
                        new BigDecimal("2.00"),
                        false,
                        List.of(
                                new ActividadIn.OpcionIn("Córnea", true),
                                new ActividadIn.OpcionIn("Esclerótica", false))))));
        practicaCursoService.asociarExistentes(docenteId, cursoPubBorrador.id(),
                new AsociarPracticasIn(List.of(actQuizCreada.id())));

        // Examen final interrumpido con solo 2 de las 4 preguntas.
        var exCfg = examenCursoService.guardarConfiguracion(docenteId, cursoPubBorrador.id(), new ExamenConfigIn(
                SemillaDemoServiceImpl.EXAMEN_FINAL_TITULO, "Instrucciones previas", 30, 2, 60, 0L));
        examenCursoService.agregarPregunta(docenteId, cursoPubBorrador.id(), new PreguntaMotorIn(
                TipoPregunta.ALTERNATIVAS.name(),
                "¿Qué capa vascular pigmentada ubicada entre la esclerótica y la retina nutre a la retina y reduce reflejos internos?",
                "Explicación 1.",
                new BigDecimal("2.50"),
                false,
                List.of(
                        new PreguntaMotorIn.OpcionIn("Coroides", true),
                        new PreguntaMotorIn.OpcionIn("Córnea", false))));
        examenCursoService.agregarPregunta(docenteId, cursoPubBorrador.id(), new PreguntaMotorIn(
                TipoPregunta.ALTERNATIVAS.name(),
                "¿En qué región especializada de la retina se concentra la mayor agudeza visual central?",
                "Explicación 2.",
                new BigDecimal("2.50"),
                false,
                List.of(
                        new PreguntaMotorIn.OpcionIn("Fóvea", true),
                        new PreguntaMotorIn.OpcionIn("Disco óptico", false))));
        assertThat(exCfg.version()).isGreaterThanOrEqualTo(0L);

        // Actividad general admin en BORRADOR y apunte de papelera aún activo.
        UUID actAdminId = ejecutarComo(adminId, List.of("ADMIN"), () ->
                adminActividadService.crear(adminId, new ActividadIn(
                        SemillaDemoServiceImpl.ACT_ADMIN_PUBLICADA,
                        "Actividad admin interrumpida antes de publicar.",
                        Actividad.PRACTICA_QUIZ,
                        modelo.getId(),
                        List.of(porMesh.get("cornea")),
                        0L,
                        List.of(new ActividadIn.PreguntaIn(
                                TipoPregunta.ALTERNATIVAS.name(),
                                "¿Cuál es la primera estructura transparente que atraviesa la luz al ingresar al globo ocular?",
                                "Explicación.",
                                new BigDecimal("1.00"),
                                false,
                                List.of(
                                        new ActividadIn.OpcionIn("Córnea", true),
                                        new ActividadIn.OpcionIn("Retina", false)))))).id());

        apuntePersonalService.crear(
                est1Id,
                new ApunteIn(
                        SemillaDemoServiceImpl.APUNTE_EST1_PAPELERA,
                        "<p>Apunte creado antes de interrupción previa a eliminar.</p>",
                        "Ojo humano",
                        porMesh.get("esclerotica"),
                        null));

        // Ejecutar recuperación sobre Fase A.
        var recuperadaA = semillaDemoService.inicializar(claves);
        assertThat(recuperadaA.cuentas()).hasSize(5);
        assertThat(cursoService.detalle(docenteId, cursoPubBorrador.id()).estado()).isEqualTo("PUBLICADO");
        assertThat(cursoService.papelera(docenteId, "", PageRequest.of(0, 10)).totalElements()).isEqualTo(1);
        assertThat(examenCursoService.obtener(docenteId, cursoPubBorrador.id()).cantidadPreguntas()).isEqualTo(20);
        assertThat(apuntePersonalService.listar(est1Id, "", "", true, PageRequest.of(0, 10)).totalElements()).isEqualTo(1);

        // Fase B: simular interrupción a mitad de intentos (INICIADO sin entregar) y transiciones de fichas asignadas.
        sql.update("DELETE FROM respuesta_practica_curso_opcion");
        sql.update("DELETE FROM respuesta_practica_curso");
        sql.update("DELETE FROM intento_practica_curso");
        sql.update("DELETE FROM respuesta_intento_opcion");
        sql.update("DELETE FROM respuesta_intento");
        sql.update("DELETE FROM intento_actividad");

        practicaUnificadaService.iniciarOReanudar(est1Id, cursoPubBorrador.id());
        evaluacionIntentoService.iniciarOReanudarExamenCurso(est1Id, cursoPubBorrador.id());
        evaluacionIntentoService.iniciar(est1Id, actAdminId);
        assertThat(practicaUnificadaService.resumen(est1Id, cursoPubBorrador.id()).tieneIntentoActivo()).isTrue();
        assertThat(evaluacionIntentoService.resumenExamenCurso(est1Id, cursoPubBorrador.id()).tieneIntentoActivo()).isTrue();
        assertThat(evaluacionIntentoService.resumen(est1Id, actAdminId, null, false).tieneIntentoActivo()).isTrue();

        UUID inscripcionId = inscripciones.findByCursoIdAndEstudianteId(cursoPubBorrador.id(), est1Id)
                .orElseThrow().getId();

        for (var f : fichaAsignadaService.listarActivasPorInscripcion(
                docenteId, inscripcionId, "", "", PageRequest.of(0, 10)).items()) {
            if (SemillaDemoServiceImpl.FICHA_PUBLICADA.equals(f.titulo())) {
                fichaAsignadaService.cambiarPublicacion(
                        docenteId, f.id(), new FichaAsignadaDtos.FichaAsignadaPublicarIn(false, f.version()));
            } else if (SemillaDemoServiceImpl.FICHA_RESTAURADA_BORRADOR.equals(f.titulo())) {
                fichaAsignadaService.eliminarLogicamente(docenteId, f.id(), f.version());
            }
        }
        for (var f : fichaAsignadaService.listarEliminadasPorInscripcion(
                docenteId, inscripcionId, "", PageRequest.of(0, 10)).items()) {
            if (SemillaDemoServiceImpl.FICHA_PAPELERA.equals(f.titulo())) {
                fichaAsignadaService.restaurarABorrador(docenteId, f.id(), f.version());
            }
        }

        // Ejecutar recuperación sobre Fase B: debe finalizar los intentos INICIADO sin crear segundos intentos y converger las 3 fichas.
        semillaDemoService.inicializar(claves);

        var resPractica = practicaUnificadaService.resumen(est1Id, cursoPubBorrador.id());
        assertThat(resPractica.tieneIntentoActivo()).isFalse();
        assertThat(resPractica.cantidadIntentos()).isEqualTo(1);

        var resExamen = evaluacionIntentoService.resumenExamenCurso(est1Id, cursoPubBorrador.id());
        assertThat(resExamen.tieneIntentoActivo()).isFalse();
        assertThat(resExamen.intentosUtilizados()).isEqualTo(1);
        assertThat(resExamen.estadoReal()).isEqualTo("APROBADO");

        var resPub = evaluacionIntentoService.resumen(est1Id, actAdminId, null, false);
        assertThat(resPub.tieneIntentoActivo()).isFalse();
        assertThat(resPub.intentosUtilizados()).isEqualTo(1);

        assertThat(fichaAsignadaService.listarPublicadasEstudiante(
                est1Id, cursoPubBorrador.id(), "", PageRequest.of(0, 10)).totalElements()).isEqualTo(1);
        assertThat(fichaAsignadaService.listarActivasPorInscripcion(
                docenteId, inscripcionId, "", "", PageRequest.of(0, 10)).totalElements()).isEqualTo(2);
        assertThat(fichaAsignadaService.listarEliminadasPorInscripcion(
                docenteId, inscripcionId, "", PageRequest.of(0, 10)).totalElements()).isEqualTo(1);

        // Una ejecución adicional tras converger no crea ni modifica ningún recurso.
        var estable = semillaDemoService.inicializar(claves);
        assertThat(estable.recursosCreados()).isZero();
    }

    private static MockMultipartFile pngMinimo() {
        try {
            BufferedImage img = new BufferedImage(64, 64, BufferedImage.TYPE_INT_ARGB);
            Graphics2D g = img.createGraphics();
            g.setColor(Color.DARK_GRAY);
            g.fillRect(0, 0, 64, 64);
            g.dispose();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            ImageIO.write(img, "PNG", out);
            return new MockMultipartFile("archivo", "demo.png", "image/png", out.toByteArray());
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    private <T> T ejecutarComo(UUID actorId, List<String> roles, Supplier<T> accion) {
        SecurityContext previo = SecurityContextHolder.getContext();
        try {
            SecurityContext ctx = SecurityContextHolder.createEmptyContext();
            var auths = roles.stream().map(SimpleGrantedAuthority::new).toList();
            ctx.setAuthentication(new UsernamePasswordAuthenticationToken(actorId.toString(), null, auths));
            SecurityContextHolder.setContext(ctx);
            return accion.get();
        } finally {
            SecurityContextHolder.setContext(previo);
        }
    }

    private static String claveAleatoria(String prefijo) {
        return prefijo + UUID.randomUUID().toString().replace("-", "").substring(0, 14) + "!";
    }
}
