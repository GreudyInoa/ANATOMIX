package cl.anatomix;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import cl.anatomix.dto.AdminDtos;
import cl.anatomix.dto.CatalogoAnatomiaOut;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.AuditoriaConsolidada;
import cl.anatomix.repository.AuditoriaConsolidadaRepository;
import cl.anatomix.service.AdminPanelService;
import cl.anatomix.service.CatalogoAnatomiaService;
import cl.anatomix.service.ProvisionAdminService;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.EntityManagerFactory;
import java.lang.reflect.Method;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.hibernate.SessionFactory;
import org.hibernate.annotations.Immutable;
import org.hibernate.cfg.AvailableSettings;
import org.hibernate.resource.jdbc.spi.StatementInspector;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.orm.jpa.HibernatePropertiesCustomizer;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataAccessException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.TestPropertySource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@Import(PersistenciaYPaginacionEva3Tests.SqlInspectorConfig.class)
class PersistenciaYPaginacionEva3Tests extends PruebasHttp {

    private static final String ADMIN_EMAIL = correoNuevo();
    private static final String ADMIN_PASSWORD = UUID.randomUUID().toString();
    private static UUID adminId;

    static final List<String> SQL_CAPTURADAS = new CopyOnWriteArrayList<>();

    @TestConfiguration
    static class SqlInspectorConfig {
        @Bean
        HibernatePropertiesCustomizer registrarInspectorSql() {
            return props -> props.put(AvailableSettings.STATEMENT_INSPECTOR, (StatementInspector) sql -> {
                SQL_CAPTURADAS.add(sql);
                return sql;
            });
        }
    }

    @Autowired EntityManagerFactory emf;
    @Autowired DataSource dataSource;
    @Autowired CatalogoAnatomiaService catalogoAnatomia;
    @Autowired AdminPanelService adminPanel;

    @BeforeAll
    static void provisionInicial(@Autowired ProvisionAdminService provision) {
        adminId = provision.provisionar(ADMIN_EMAIL, ADMIN_PASSWORD);
    }

    @Test
    void catalogosSinConsultasNMasUnoMantienenCorrectitudYOrdenConMultiplesUnidades() throws Exception {
        Cuenta docente = crearDocenteAprobado();
        Cuenta estudiante = registrar();
        autenticar(estudiante);
        NavegadorDePrueba admin = sesionAdmin();
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();

        // Escenario base (semilla: 1 unidad, 1 modelo utilizable, 16 estructuras).
        stats.clear();
        SQL_CAPTURADAS.clear();
        CatalogoAnatomiaOut catDocBase = catalogoAnatomia.catalogo(docente.id());
        long consultasDocBase = stats.getPrepareStatementCount();
        assertThat(consultasDocBase).isEqualTo(4L);
        assertThat(catDocBase.unidades()).hasSize(1);

        autenticarContextoAdmin();
        long consultasAdminBase;
        try {
            stats.clear();
            SQL_CAPTURADAS.clear();
            AdminDtos.CatalogoAdminOut catAdminBase = adminPanel.catalogo(adminId);
            consultasAdminBase = stats.getPrepareStatementCount();
            assertThat(consultasAdminBase).isEqualTo(6L);
            assertThat(catAdminBase.unidades()).hasSize(1);
        } finally {
            SecurityContextHolder.clearContext();
        }

        // Agregar 5 unidades DISPONIBLES (10 modelos, 30 estructuras), 1 unidad PROXIMAMENTE y 1 modelo RETIRADO.
        List<UUID> unidadesAgregadas = new ArrayList<>();
        for (int u = 1; u <= 5; u++) {
            UUID uId = UUID.randomUUID();
            unidadesAgregadas.add(uId);
            sql.update("insert into unidad_anatomica(id, nombre, slug, estado) values (?, ?, ?, 'DISPONIBLE')",
                    uId, "Sistema Prueba " + u, "sistema-prueba-" + u);
            for (int m = 1; m <= 2; m++) {
                UUID mId = UUID.randomUUID();
                sql.update("""
                        insert into modelo_anatomico(id, unidad_id, ruta_privada, formato, autor, licencia,
                            version_activo, bytes, sha256, estado)
                        values (?, ?, ?, 'GLB', 'Autor Sintético', 'CC BY 4.0', ?, 2048, ?, 'DISPONIBLE')
                        """, mId, uId, "exports/prueba-u" + u + "-m" + m + ".glb", "2." + m + ".0",
                        String.valueOf(u).repeat(64));
                for (int e = 0; e < 3; e++) {
                    sql.update("""
                            insert into estructura_anatomica(id, modelo_id, mesh_key, nombre, orden)
                            values (?, ?, ?, ?, ?)
                            """, UUID.randomUUID(), mId, "malla_" + u + "_" + m + "_" + e, "Estructura " + e, e);
                }
            }
        }
        UUID unidadProxId = UUID.randomUUID();
        sql.update("insert into unidad_anatomica(id, nombre, slug, estado) values (?, 'Corazón Futuro', 'corazon-futuro', 'PROXIMAMENTE')",
                unidadProxId);
        UUID modeloRetiradoId = UUID.randomUUID();
        sql.update("""
                insert into modelo_anatomico(id, unidad_id, ruta_privada, formato, autor, licencia,
                    version_activo, bytes, sha256, estado)
                values (?, ?, 'exports/retirado.glb', 'GLB', 'Autor', 'CC BY 4.0', '0.1.0-retirado', 1024, ?, 'RETIRADO')
                """, modeloRetiradoId, Actividad.OJO_ID, "9".repeat(64));

        // Escenario escalado: 7 unidades, 12 modelos, 46 estructuras -> las consultas NO deben crecer.
        stats.clear();
        SQL_CAPTURADAS.clear();
        CatalogoAnatomiaOut catDocEscalado = catalogoAnatomia.catalogo(docente.id());
        long consultasDocEscalado = stats.getPrepareStatementCount();
        assertThat(consultasDocEscalado)
                .as("El catálogo docente debe mantener número constante de consultas SQL")
                .isEqualTo(consultasDocBase)
                .isEqualTo(4L);

        assertThat(catDocEscalado.unidades()).hasSize(6);
        assertThat(catDocEscalado.unidades())
                .extracting(CatalogoAnatomiaOut.Unidad::nombre)
                .isSortedAccordingTo(Comparator.naturalOrder());
        assertThat(catDocEscalado.unidades())
                .extracting(CatalogoAnatomiaOut.Unidad::slug)
                .doesNotContain("corazon-futuro");
        for (CatalogoAnatomiaOut.Unidad unidad : catDocEscalado.unidades()) {
            assertThat(unidad.modelos()).isNotEmpty();
            assertThat(unidad.modelos())
                    .extracting(CatalogoAnatomiaOut.Modelo::id)
                    .doesNotContain(modeloRetiradoId)
                    .doesNotHaveDuplicates();
            assertThat(unidad.modelos())
                    .extracting(CatalogoAnatomiaOut.Modelo::versionActivo)
                    .isSortedAccordingTo(Comparator.reverseOrder());
            for (CatalogoAnatomiaOut.Modelo modelo : unidad.modelos()) {
                assertThat(modelo.estructuras())
                        .extracting(CatalogoAnatomiaOut.Estructura::orden)
                        .isSorted();
            }
        }

        autenticarContextoAdmin();
        try {
            stats.clear();
            SQL_CAPTURADAS.clear();
            AdminDtos.CatalogoAdminOut catAdminEscalado = adminPanel.catalogo(adminId);
            long consultasAdminEscalado = stats.getPrepareStatementCount();
            assertThat(consultasAdminEscalado)
                    .as("El catálogo administrativo debe mantener número constante de consultas SQL")
                    .isEqualTo(consultasAdminBase)
                    .isEqualTo(6L);

            assertThat(catAdminEscalado.unidades()).hasSize(7);
            assertThat(catAdminEscalado.unidades())
                    .extracting(AdminDtos.UnidadCatalogoOut::slug)
                    .contains("ojo-humano", "corazon-futuro");
            AdminDtos.UnidadCatalogoOut ojoAdmin = catAdminEscalado.unidades().stream()
                    .filter(u -> u.id().equals(Actividad.OJO_ID))
                    .findFirst()
                    .orElseThrow();
            assertThat(ojoAdmin.modelos())
                    .extracting(AdminDtos.ModeloCatalogoOut::id)
                    .contains(modeloRetiradoId)
                    .doesNotHaveDuplicates();
        } finally {
            SecurityContextHolder.clearContext();
        }

        // Verificación de contratos HTTP y seguridad de catálogos.
        estudiante.sesion().problema(estudiante.sesion().get("/api/docente/catalogo-anatomia"), 403);
        JsonNode respDoc = docente.sesion().json(docente.sesion().get("/api/docente/catalogo-anatomia"), 200);
        assertThat(respDoc.required("unidades")).hasSize(6);
        assertThat(respDoc.toString()).doesNotContain("rutaPrivada", "exports/");

        docente.sesion().problema(docente.sesion().get("/api/admin/catalogo"), 403);
        JsonNode respAdmin = admin.json(admin.get("/api/admin/catalogo"), 200);
        assertThat(respAdmin.required("unidades")).hasSize(7);
        assertThat(respAdmin.toString()).doesNotContain("rutaPrivada", "exports/");
    }

    @Test
    void paginacionRealEnBaseDeDatosParaFichasDocenteYEstudianteConFiltrosYSeguridad() throws Exception {
        Cuenta docenteA = crearDocenteAprobado();
        Cuenta docenteB = crearDocenteAprobado();
        Cuenta estudianteA = registrar();
        autenticar(estudianteA);
        Cuenta estudianteB = registrar();
        autenticar(estudianteB);

        UUID cursoAId = crearYPublicarCurso(docenteA, "Curso Paginación Fichas A");
        String codigoA = docenteA.sesion().json(docenteA.sesion().get("/api/docente/cursos/" + cursoAId + "/invitacion"), 200)
                .required("codigo").asText();
        UUID inscripcionAId = UUID.fromString(estudianteA.sesion().json(
                estudianteA.sesion().post("/api/me/inscripciones", Map.of("codigo", codigoA)), 201)
                .required("inscripcionId").asText());
        UUID inscripcionBId = UUID.fromString(estudianteB.sesion().json(
                estudianteB.sesion().post("/api/me/inscripciones", Map.of("codigo", codigoA)), 201)
                .required("inscripcionId").asText());

        UUID cursoBId = crearYPublicarCurso(docenteB, "Curso Ajeno Fichas B");

        // Crear 5 fichas activas (3 PUBLICADA + 2 BORRADOR) y 3 eliminadas para estudiante A.
        crearFicha(docenteA, inscripcionAId, "Ficha 01 Córnea", "<p>Contenido sobre refracción corneal.</p>", true);
        crearFicha(docenteA, inscripcionAId, "Ficha 02 Iris", "<p>Contenido sobre pupila y luz.</p>", true);
        crearFicha(docenteA, inscripcionAId, "Ficha 03 Retina", "<p>Contenido sobre fotorreceptores.</p>", true);
        crearFicha(docenteA, inscripcionAId, "Ficha 04 Borrador Alfa", "<p>Borrador sobre refracción ocular.</p>", false);
        crearFicha(docenteA, inscripcionAId, "Ficha 05 Borrador Beta", "<p>Borrador interno docente.</p>", false);

        for (int i = 1; i <= 3; i++) {
            JsonNode eliminable = crearFicha(docenteA, inscripcionAId, "Ficha Papelera 0" + i,
                    "<p>Contenido destinado a papelera número " + i + ".</p>", false);
            assertThat(docenteA.sesion().cambiar(
                    "DELETE",
                    "/api/docente/fichas/" + eliminable.required("id").asText() + "?version=" + eliminable.required("version").asLong(),
                    Map.of()).statusCode()).isEqualTo(204);
        }

        // Ficha publicada dirigida únicamente a estudiante B en el mismo curso A.
        crearFicha(docenteA, inscripcionBId, "Ficha Exclusiva Estudiante B",
                "<p>Ficha privada dirigida únicamente al estudiante B.</p>", true);

        // 1. Paginación real de fichas activas del docente: primera, intermedia, última y vacía.
        SQL_CAPTURADAS.clear();
        JsonNode p0 = docenteA.sesion().json(docenteA.sesion().get(
                "/api/docente/estudiantes/" + inscripcionAId + "/fichas?page=0&size=2&sort=titulo,asc"), 200);
        assertThat(contienePaginacionSql(SQL_CAPTURADAS, "ficha_asignada")).isTrue();
        assertThat(p0.required("totalElements").asInt()).isEqualTo(5);
        assertThat(p0.required("totalPages").asInt()).isEqualTo(3);
        assertThat(p0.required("items")).hasSize(2);

        JsonNode p1 = docenteA.sesion().json(docenteA.sesion().get(
                "/api/docente/estudiantes/" + inscripcionAId + "/fichas?page=1&size=2&sort=titulo,asc"), 200);
        JsonNode p2 = docenteA.sesion().json(docenteA.sesion().get(
                "/api/docente/estudiantes/" + inscripcionAId + "/fichas?page=2&size=2&sort=titulo,asc"), 200);
        JsonNode pVacia = docenteA.sesion().json(docenteA.sesion().get(
                "/api/docente/estudiantes/" + inscripcionAId + "/fichas?page=5&size=2&sort=titulo,asc"), 200);

        assertThat(p1.required("items")).hasSize(2);
        assertThat(p2.required("items")).hasSize(1);
        assertThat(pVacia.required("items")).isEmpty();
        assertThat(pVacia.required("totalElements").asInt()).isEqualTo(5);

        List<String> titulosRecorridos = new ArrayList<>();
        p0.required("items").forEach(n -> titulosRecorridos.add(n.required("titulo").asText()));
        p1.required("items").forEach(n -> titulosRecorridos.add(n.required("titulo").asText()));
        p2.required("items").forEach(n -> titulosRecorridos.add(n.required("titulo").asText()));
        assertThat(titulosRecorridos).containsExactly(
                "Ficha 01 Córnea", "Ficha 02 Iris", "Ficha 03 Retina", "Ficha 04 Borrador Alfa", "Ficha 05 Borrador Beta");

        // Filtros combinados (estado + q).
        JsonNode filtradas = docenteA.sesion().json(docenteA.sesion().get(
                "/api/docente/estudiantes/" + inscripcionAId + "/fichas?estado=PUBLICADA&q=refracci%C3%B3n"), 200);
        assertThat(filtradas.required("totalElements").asInt()).isEqualTo(1);
        assertThat(filtradas.required("items").get(0).required("titulo").asText()).isEqualTo("Ficha 01 Córnea");

        // Validaciones de orden, estado y tamaño.
        docenteA.sesion().problema(docenteA.sesion().get(
                "/api/docente/estudiantes/" + inscripcionAId + "/fichas?sort=contenido,asc"), 400);
        docenteA.sesion().problema(docenteA.sesion().get(
                "/api/docente/estudiantes/" + inscripcionAId + "/fichas?size=51"), 400);
        docenteA.sesion().problema(docenteA.sesion().get(
                "/api/docente/estudiantes/" + inscripcionAId + "/fichas?estado=ELIMINADA"), 400);

        // 2. Paginación real en papelera de fichas del docente.
        SQL_CAPTURADAS.clear();
        JsonNode pap0 = docenteA.sesion().json(docenteA.sesion().get(
                "/api/docente/estudiantes/" + inscripcionAId + "/fichas/papelera?page=0&size=2&sort=titulo,asc"), 200);
        assertThat(contienePaginacionSql(SQL_CAPTURADAS, "ficha_asignada")).isTrue();
        JsonNode pap1 = docenteA.sesion().json(docenteA.sesion().get(
                "/api/docente/estudiantes/" + inscripcionAId + "/fichas/papelera?page=1&size=2&sort=titulo,asc"), 200);
        assertThat(pap0.required("totalElements").asInt()).isEqualTo(3);
        assertThat(pap0.required("items")).hasSize(2);
        assertThat(pap1.required("items")).hasSize(1);
        assertThat(pap0.required("items").get(0).required("titulo").asText()).isEqualTo("Ficha Papelera 01");
        assertThat(pap1.required("items").get(0).required("titulo").asText()).isEqualTo("Ficha Papelera 03");

        // 3. Paginación real de fichas publicadas del estudiante y aislamiento entre titulares.
        SQL_CAPTURADAS.clear();
        JsonNode est0 = estudianteA.sesion().json(estudianteA.sesion().get(
                "/api/me/cursos/" + cursoAId + "/fichas?page=0&size=2&sort=titulo,asc"), 200);
        assertThat(contienePaginacionSql(SQL_CAPTURADAS, "ficha_asignada")).isTrue();
        JsonNode est1 = estudianteA.sesion().json(estudianteA.sesion().get(
                "/api/me/cursos/" + cursoAId + "/fichas?page=1&size=2&sort=titulo,asc"), 200);
        assertThat(est0.required("totalElements").asInt()).isEqualTo(3);
        assertThat(est0.required("totalPages").asInt()).isEqualTo(2);
        assertThat(est0.required("items")).hasSize(2);
        assertThat(est1.required("items")).hasSize(1);

        List<String> titulosEstA = new ArrayList<>();
        est0.required("items").forEach(n -> titulosEstA.add(n.required("titulo").asText()));
        est1.required("items").forEach(n -> titulosEstA.add(n.required("titulo").asText()));
        assertThat(titulosEstA).containsExactly("Ficha 01 Córnea", "Ficha 02 Iris", "Ficha 03 Retina");

        JsonNode estB = estudianteB.sesion().json(estudianteB.sesion().get(
                "/api/me/cursos/" + cursoAId + "/fichas?page=0&size=10"), 200);
        assertThat(estB.required("totalElements").asInt()).isEqualTo(1);
        assertThat(estB.required("items").get(0).required("titulo").asText()).isEqualTo("Ficha Exclusiva Estudiante B");

        // Validación de parámetros y protección de recursos ajenos.
        estudianteA.sesion().problema(estudianteA.sesion().get(
                "/api/me/cursos/" + cursoAId + "/fichas?sort=inscripcionId,asc"), 400);
        estudianteA.sesion().problema(estudianteA.sesion().get(
                "/api/me/cursos/" + cursoBId + "/fichas"), 403);
        docenteB.sesion().problema(docenteB.sesion().get(
                "/api/docente/estudiantes/" + inscripcionAId + "/fichas"), 403);
        docenteB.sesion().problema(docenteB.sesion().get(
                "/api/docente/estudiantes/" + inscripcionAId + "/fichas/papelera"), 403);
    }

    @Test
    void paginacionRealEnBaseDeDatosParaVideosPublicadosPapeleraAdminYAuditoriaConsolidada() throws Exception {
        NavegadorDePrueba admin = sesionAdmin();
        Cuenta docente = crearDocenteAprobado();
        Cuenta estudiante = registrar();
        autenticar(estudiante);

        UUID unidadOjo = Actividad.OJO_ID;
        UUID modeloOjo = UUID.fromString("00000000-0000-0000-0000-000000000101");
        UUID estructuraCornea = UUID.fromString("00000000-0000-0000-0000-000000000202");
        UUID estructuraIris = UUID.fromString("00000000-0000-0000-0000-000000000203");

        // 5 videos publicados + 1 borrador + 2 enviados a papelera administrativa.
        for (int i = 1; i <= 5; i++) {
            crearVideoAdmin(admin, "Video Publicado 0" + i, unidadOjo, modeloOjo,
                    i <= 2 ? estructuraCornea : estructuraIris, true);
        }
        crearVideoAdmin(admin, "Video Borrador Oculto", unidadOjo, modeloOjo, estructuraCornea, false);
        for (int i = 1; i <= 2; i++) {
            JsonNode vid = crearVideoAdmin(admin, "Video Papelera Admin 0" + i, unidadOjo, modeloOjo, estructuraIris, false);
            assertThat(admin.cambiar("DELETE", "/api/admin/videos/" + vid.required("id").asText(), Map.of()).statusCode())
                    .isEqualTo(204);
        }

        // 3 actividades generales admin enviadas a papelera administrativa.
        for (int i = 1; i <= 3; i++) {
            JsonNode act = admin.json(admin.post("/api/admin/actividades", Map.of(
                    "titulo", "Actividad Papelera Admin 0" + i,
                    "descripcion", "Descripción general de prueba.",
                    "version", 0,
                    "preguntas", List.of())), 201);
            assertThat(admin.cambiar("DELETE", "/api/admin/actividades/" + act.required("id").asText(), Map.of()).statusCode())
                    .isEqualTo(204);
        }

        // Actividad privada de docente eliminada -> NO debe aparecer jamás en papelera administrativa.
        JsonNode actDocente = docente.sesion().json(docente.sesion().post("/api/docente/actividades", Map.of(
                "titulo", "Actividad Privada Docente Papelera",
                "descripcion", "Descripción privada docente.",
                "version", 0,
                "preguntas", List.of())), 201);
        assertThat(docente.sesion().cambiar("DELETE", "/api/docente/actividades/" + actDocente.required("id").asText(),
                Map.of()).statusCode()).isEqualTo(204);

        // Curso docente enviado a papelera -> genera registro en auditoria_papelera_curso.
        UUID cursoDocId = crearYPublicarCurso(docente, "Curso Auditado Papelera");
        JsonNode cursoDet = docente.sesion().json(docente.sesion().get("/api/docente/cursos/" + cursoDocId), 200);
        assertThat(docente.sesion().cambiar(
                "DELETE",
                "/api/docente/cursos/" + cursoDocId + "?version=" + cursoDet.required("version").asLong(),
                Map.of()).statusCode()).isEqualTo(204);

        // Registro de recuperación CLI en auditoria_recuperacion_admin.
        sql.update("insert into auditoria_recuperacion_admin(id, usuario_id, operador, recuperado_en) values (?, ?, 'operador-prueba', ?)",
                UUID.randomUUID(), adminId, Timestamp.from(Instant.now()));

        // Solicitud docente resuelta heredada (sin fila homóloga en auditoria_admin) para comprobar consolidación.
        UUID solLegadaId = UUID.randomUUID();
        sql.update("""
                insert into solicitud_docente(id, solicitante_id, institucion, motivo, correo_institucional,
                    estado, creado_en, decidido_por, decidido_en, motivo_decision, version)
                values (?, ?, 'Liceo Consolidado', 'Respaldo de prueba', 'docente@liceo.example',
                    'APROBADA', ?, ?, ?, 'Verificación histórica', 1)
                """, solLegadaId, estudiante.id(), Timestamp.from(Instant.now().minusSeconds(60)), adminId,
                Timestamp.from(Instant.now()));

        // 1. Paginación real de /api/videos/publicados.
        SQL_CAPTURADAS.clear();
        JsonNode vp0 = estudiante.sesion().json(estudiante.sesion().get(
                "/api/videos/publicados?unidadId=" + unidadOjo + "&q=Video%20Publicado&page=0&size=2&sort=titulo,asc"), 200);
        assertThat(contienePaginacionSql(SQL_CAPTURADAS, "video_educativo")).isTrue();
        JsonNode vp1 = estudiante.sesion().json(estudiante.sesion().get(
                "/api/videos/publicados?unidadId=" + unidadOjo + "&q=Video%20Publicado&page=1&size=2&sort=titulo,asc"), 200);
        JsonNode vp2 = estudiante.sesion().json(estudiante.sesion().get(
                "/api/videos/publicados?unidadId=" + unidadOjo + "&q=Video%20Publicado&page=2&size=2&sort=titulo,asc"), 200);
        JsonNode vpVacia = estudiante.sesion().json(estudiante.sesion().get(
                "/api/videos/publicados?unidadId=" + unidadOjo + "&q=Video%20Publicado&page=4&size=2&sort=titulo,asc"), 200);

        assertThat(vp0.required("totalElements").asInt()).isEqualTo(5);
        assertThat(vp0.required("totalPages").asInt()).isEqualTo(3);
        assertThat(vp0.required("items")).hasSize(2);
        assertThat(vp1.required("items")).hasSize(2);
        assertThat(vp2.required("items")).hasSize(1);
        assertThat(vpVacia.required("items")).isEmpty();

        List<String> titulosVideos = new ArrayList<>();
        vp0.required("items").forEach(n -> titulosVideos.add(n.required("titulo").asText()));
        vp1.required("items").forEach(n -> titulosVideos.add(n.required("titulo").asText()));
        vp2.required("items").forEach(n -> titulosVideos.add(n.required("titulo").asText()));
        assertThat(titulosVideos).containsExactly(
                "Video Publicado 01", "Video Publicado 02", "Video Publicado 03", "Video Publicado 04", "Video Publicado 05");

        JsonNode vpFiltrado = estudiante.sesion().json(estudiante.sesion().get(
                "/api/videos/publicados?unidadId=" + unidadOjo + "&estructuraId=" + estructuraCornea + "&q=Video%20Publicado%2002"), 200);
        assertThat(vpFiltrado.required("totalElements").asInt()).isEqualTo(1);
        assertThat(vpFiltrado.required("items").get(0).required("titulo").asText()).isEqualTo("Video Publicado 02");

        estudiante.sesion().problema(estudiante.sesion().get("/api/videos/publicados?sort=urlExterna,asc"), 400);
        estudiante.sesion().problema(estudiante.sesion().get("/api/videos/publicados?size=51"), 400);

        // 2. Paginación real global de /api/admin/papelera combinando actividades y videos sin carga completa en memoria.
        SQL_CAPTURADAS.clear();
        JsonNode pap0 = admin.json(admin.get("/api/admin/papelera?page=0&size=2&sort=titulo,asc"), 200);
        assertThat(contienePaginacionSql(SQL_CAPTURADAS, "recurso_educativo")).isTrue();
        JsonNode pap1 = admin.json(admin.get("/api/admin/papelera?page=1&size=2&sort=titulo,asc"), 200);
        JsonNode pap2 = admin.json(admin.get("/api/admin/papelera?page=2&size=2&sort=titulo,asc"), 200);

        assertThat(pap0.required("totalElements").asInt()).isEqualTo(5);
        assertThat(pap0.required("totalPages").asInt()).isEqualTo(3);

        List<String> nombresPapelera = new ArrayList<>();
        pap0.required("items").forEach(n -> nombresPapelera.add(n.required("nombre").asText()));
        pap1.required("items").forEach(n -> nombresPapelera.add(n.required("nombre").asText()));
        pap2.required("items").forEach(n -> nombresPapelera.add(n.required("nombre").asText()));
        assertThat(nombresPapelera)
                .containsExactly(
                        "Actividad Papelera Admin 01",
                        "Actividad Papelera Admin 02",
                        "Actividad Papelera Admin 03",
                        "Video Papelera Admin 01",
                        "Video Papelera Admin 02")
                .doesNotContain("Actividad Privada Docente Papelera");

        JsonNode papSoloVideos = admin.json(admin.get("/api/admin/papelera?tipo=VIDEO_GENERAL&q=02"), 200);
        assertThat(papSoloVideos.required("totalElements").asInt()).isEqualTo(1);
        assertThat(papSoloVideos.required("items").get(0).required("nombre").asText()).isEqualTo("Video Papelera Admin 02");

        admin.problema(admin.get("/api/admin/papelera?tipo=OTRO"), 400);
        admin.problema(admin.get("/api/admin/papelera?sort=estado,asc"), 400);

        // 3. Paginación real global de /api/admin/auditoria sobre v_auditoria_consolidada.
        SQL_CAPTURADAS.clear();
        JsonNode aud0 = admin.json(admin.get("/api/admin/auditoria?page=0&size=5"), 200);
        assertThat(contienePaginacionSql(SQL_CAPTURADAS, "v_auditoria_consolidada")).isTrue();
        int totalAuditoria = aud0.required("totalElements").asInt();
        int totalPaginasAuditoria = aud0.required("totalPages").asInt();
        assertThat(totalAuditoria).isGreaterThanOrEqualTo(10);
        assertThat(totalPaginasAuditoria).isGreaterThanOrEqualTo(2);

        // Recorrer todas las páginas y verificar unicidad, orden global descendente y fuentes autorizadas.
        Set<String> idsVistos = new HashSet<>();
        Set<String> fuentesVistas = new HashSet<>();
        Instant anteriorFecha = null;
        for (int p = 0; p < totalPaginasAuditoria; p++) {
            JsonNode pag = admin.json(admin.get("/api/admin/auditoria?page=" + p + "&size=5"), 200);
            for (JsonNode item : pag.required("items")) {
                assertThat(idsVistos.add(item.required("id").asText())).isTrue();
                fuentesVistas.add(item.required("origenRegistro").asText());
                Instant actual = Instant.parse(item.required("ocurridoEn").asText());
                if (anteriorFecha != null) {
                    assertThat(actual).isBeforeOrEqualTo(anteriorFecha);
                }
                anteriorFecha = actual;
            }
        }
        assertThat(idsVistos).hasSize(totalAuditoria);
        assertThat(fuentesVistas).contains("AUDITORIA_ADMIN", "SOLICITUD_DOCENTE", "AUDITORIA_RECUPERACION")
                .doesNotContain("AUDITORIA_PAPELERA_CURSO");

        // Filtros combinados en auditoría.
        JsonNode audCurso = admin.json(admin.get(
                "/api/admin/auditoria?recursoTipo=PAPELERA_CURSO&accion=ENVIADO_PAPELERA&q=Auditado"), 200);
        assertThat(audCurso.required("totalElements").asInt()).isZero();
        assertThat(admin.json(admin.get("/api/admin/auditoria?q=Auditado"), 200)
                .required("items").toString()).doesNotContain("Curso Auditado Papelera");
        assertThat(sql.queryForObject("select count(*) from auditoria_papelera_curso where curso_id = ?",
                Integer.class, cursoDocId)).isGreaterThan(0);
        UUID docenteCursoId = sql.queryForObject("select docente_usuario_id from curso where id = ?", UUID.class, cursoDocId);
        sql.update("""
                insert into auditoria_papelera_curso(id, curso_id, docente_usuario_id, curso_nombre,
                    accion, actor_sistema, ocurrido_en, detalle)
                values (?, ?, ?, 'Curso reservado privado', 'ERROR_PURGA_D18', 'SCHEDULER_D18', ?, 'Detalle interno privado')
                """, UUID.randomUUID(), cursoDocId, docenteCursoId, Timestamp.from(Instant.now()));
        JsonNode mantenimiento = admin.json(admin.get(
                "/api/admin/auditoria?recursoTipo=PAPELERA_CURSO&accion=ERROR_PURGA_D18"), 200);
        assertThat(mantenimiento.required("totalElements").asInt()).isEqualTo(1);
        JsonNode eventoMantenimiento = mantenimiento.required("items").get(0);
        assertThat(eventoMantenimiento.required("recursoNombre").asText()).isEqualTo("Curso docente");
        assertThat(eventoMantenimiento.path("recursoId").isNull()).isTrue();
        assertThat(eventoMantenimiento.path("observacion").isNull()).isTrue();
        assertThat(admin.json(admin.get("/api/admin/auditoria?q=reservado"), 200)
                .required("totalElements").asInt()).isZero();

        JsonNode audRecuperacion = admin.json(admin.get("/api/admin/auditoria?recursoTipo=CUENTA_ADMIN&q=operador-prueba"), 200);
        assertThat(audRecuperacion.required("totalElements").asInt()).isEqualTo(1);

        Instant futuro = Instant.now().plusSeconds(3600);
        JsonNode audVacia = admin.json(admin.get("/api/admin/auditoria?desde=" + futuro), 200);
        assertThat(audVacia.required("items")).isEmpty();
        assertThat(audVacia.required("totalElements").asInt()).isZero();

        admin.problema(admin.get("/api/admin/auditoria?sort=observacion,asc"), 400);
        admin.problema(admin.get("/api/admin/auditoria?size=51"), 400);

        // 4. Resumen administrativo usa consulta acotada (LIMIT 6) sobre v_auditoria_consolidada.
        SQL_CAPTURADAS.clear();
        JsonNode resumen = admin.json(admin.get("/api/admin/resumen"), 200);
        assertThat(resumen.required("actividadReciente")).hasSize(6);
        assertThat(contienePaginacionSql(SQL_CAPTURADAS, "v_auditoria_consolidada")).isTrue();

        // 5. Medición acotada de consultas SQL para papelera y auditoría con Statistics.
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        autenticarContextoAdmin();
        try {
            stats.clear();
            SQL_CAPTURADAS.clear();
            var pagPapelera = adminPanel.listarPapelera(adminId, null, null, 0, 2, "eliminadoEn,desc");
            assertThat(pagPapelera.items()).hasSize(2);
            assertThat(pagPapelera.totalElements()).isEqualTo(5);
            assertThat(stats.getPrepareStatementCount()).isLessThanOrEqualTo(5L);
            assertThat(contienePaginacionSql(SQL_CAPTURADAS, "recurso_educativo")).isTrue();

            stats.clear();
            SQL_CAPTURADAS.clear();
            var pagAuditoria = adminPanel.listarAuditoria(adminId, null, null, null, null, null, null, 0, 5, "ocurridoEn,desc");
            assertThat(pagAuditoria.items()).hasSize(5);
            assertThat(stats.getPrepareStatementCount()).isEqualTo(3L);
            assertThat(contienePaginacionSql(SQL_CAPTURADAS, "v_auditoria_consolidada")).isTrue();
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void paginacionAdminUsuariosEnBaseDeDatosSinHHH90003004NiConsultasNMasUno() throws Exception {
        String prefijo = "pagusr-" + UUID.randomUUID().toString().substring(0, 8);
        List<Cuenta> creados = new ArrayList<>();
        for (int i = 1; i <= 7; i++) {
            Cuenta c = registrar();
            sql.update("update usuario set nombre = ? where id = ?", prefijo + " Usuario 0" + i, c.id());
            if (i <= 3) {
                sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'DOCENTE') on conflict do nothing", c.id());
            }
            if (i == 7) {
                sql.update("update usuario set estado = 'BLOQUEADO' where id = ?", c.id());
            }
            creados.add(c);
        }

        Logger hibernateQueryLogger = (Logger) LoggerFactory.getLogger("org.hibernate.orm.query");
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        hibernateQueryLogger.addAppender(appender);

        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        autenticarContextoAdmin();
        try {
            // Página 0 (size=3) y página 1 (size=3) y página completa (size=7): siempre 5 SQL constantes.
            stats.clear();
            SQL_CAPTURADAS.clear();
            var pag0 = adminPanel.listarUsuarios(adminId, prefijo, null, null, 0, 3, "nombre,asc");
            long sqlPag3 = stats.getPrepareStatementCount();
            assertThat(pag0.totalElements()).isEqualTo(7);
            assertThat(pag0.totalPages()).isEqualTo(3);
            assertThat(pag0.items()).hasSize(3);
            assertThat(sqlPag3).isEqualTo(5L);
            assertThat(contienePaginacionSql(SQL_CAPTURADAS, "from usuario")).isTrue();

            stats.clear();
            SQL_CAPTURADAS.clear();
            var pagCompleta = adminPanel.listarUsuarios(adminId, prefijo, null, null, 0, 7, "nombre,asc");
            long sqlPag7 = stats.getPrepareStatementCount();
            assertThat(pagCompleta.items()).hasSize(7);
            assertThat(sqlPag7)
                    .as("La cantidad de consultas SQL no debe crecer con el tamaño de página")
                    .isEqualTo(sqlPag3)
                    .isEqualTo(5L);

            // Verificar filtros por rol y estado más orden de roles precargados por lotes.
            var soloDocentes = adminPanel.listarUsuarios(adminId, prefijo, "DOCENTE", "ACTIVO", 0, 10, "nombre,asc");
            assertThat(soloDocentes.totalElements()).isEqualTo(3);
            assertThat(soloDocentes.items())
                    .allSatisfy(u -> assertThat(u.roles()).containsExactly("DOCENTE", "ESTUDIANTE"));

            var bloqueados = adminPanel.listarUsuarios(adminId, prefijo, null, "BLOQUEADO", 0, 10, "nombre,asc");
            assertThat(bloqueados.totalElements()).isEqualTo(1);
            assertThat(bloqueados.items().get(0).estado()).isEqualTo("BLOQUEADO");

            // Ausencia estricta del aviso HHH90003004 (paginación en memoria de Hibernate).
            assertThat(appender.list)
                    .extracting(ILoggingEvent::getFormattedMessage)
                    .noneMatch(msg -> msg.contains("HHH90003004"));
        } finally {
            SecurityContextHolder.clearContext();
            hibernateQueryLogger.detachAppender(appender);
        }

        // Contrato HTTP y seguridad sin exponer passwordHash.
        NavegadorDePrueba admin = sesionAdmin();
        JsonNode resp = admin.json(admin.get("/api/admin/usuarios?q=" + prefijo + "&page=0&size=2&sort=nombre,asc"), 200);
        assertThat(resp.required("totalElements").asInt()).isEqualTo(7);
        assertThat(resp.required("items")).hasSize(2);
        assertThat(resp.toString()).doesNotContain("passwordHash", "$2a$", "$2b$");
        assertThat(creados).hasSize(7);
    }

    @Test
    void videosPublicadosPorEstructuraMeshKeyYAccesoMasAllaDelPrimerLimiteDePagina() throws Exception {
        NavegadorDePrueba admin = sesionAdmin();
        Cuenta estudiante = registrar();
        autenticar(estudiante);

        UUID unidadOjo = Actividad.OJO_ID;
        UUID modeloOjo = UUID.fromString("00000000-0000-0000-0000-000000000101");
        UUID estructuraCornea = UUID.fromString("00000000-0000-0000-0000-000000000202");
        UUID estructuraRetina = UUID.fromString("00000000-0000-0000-0000-000000000205");
        String tag = "exp-" + UUID.randomUUID().toString().substring(0, 8);

        for (int i = 1; i <= 4; i++) {
            crearVideoAdminOpcional(admin, tag + " Cornea 0" + i, unidadOjo, modeloOjo, estructuraCornea, true);
        }
        crearVideoAdminOpcional(admin, tag + " Retina 01", unidadOjo, modeloOjo, estructuraRetina, true);
        for (int i = 1; i <= 2; i++) {
            crearVideoAdminOpcional(admin, tag + " General Ojo 0" + i, unidadOjo, null, null, true);
        }

        // Paginación progresiva por estructuraMeshKey=cornea (size=2 -> 2 páginas, accede a registros 3 y 4).
        SQL_CAPTURADAS.clear();
        JsonNode c0 = estudiante.sesion().json(estudiante.sesion().get(
                "/api/videos/publicados?unidadId=" + unidadOjo + "&estructuraMeshKey=cornea&q=" + tag + "&page=0&size=2&sort=titulo,asc"), 200);
        assertThat(contienePaginacionSql(SQL_CAPTURADAS, "video_educativo")).isTrue();
        JsonNode c1 = estudiante.sesion().json(estudiante.sesion().get(
                "/api/videos/publicados?unidadId=" + unidadOjo + "&estructuraMeshKey=cornea&q=" + tag + "&page=1&size=2&sort=titulo,asc"), 200);

        assertThat(c0.required("totalElements").asInt()).isEqualTo(4);
        assertThat(c0.required("totalPages").asInt()).isEqualTo(2);
        assertThat(c0.required("items").findValuesAsText("titulo"))
                .containsExactly(tag + " Cornea 01", tag + " Cornea 02");
        assertThat(c1.required("items").findValuesAsText("titulo"))
                .containsExactly(tag + " Cornea 03", tag + " Cornea 04");

        // Estructura específica retina queda accesible directamente en página 0 sin quedar oculta tras otros videos.
        JsonNode ret = estudiante.sesion().json(estudiante.sesion().get(
                "/api/videos/publicados?unidadId=" + unidadOjo + "&estructuraMeshKey=retina&q=" + tag + "&page=0&size=2"), 200);
        assertThat(ret.required("totalElements").asInt()).isEqualTo(1);
        assertThat(ret.required("items").get(0).required("titulo").asText()).isEqualTo(tag + " Retina 01");

        // Fallback soloGenerales=true devuelve únicamente videos sin estructuraId y pagina progresivamente.
        JsonNode g0 = estudiante.sesion().json(estudiante.sesion().get(
                "/api/videos/publicados?unidadId=" + unidadOjo + "&soloGenerales=true&q=" + tag + "&page=0&size=1&sort=titulo,asc"), 200);
        JsonNode g1 = estudiante.sesion().json(estudiante.sesion().get(
                "/api/videos/publicados?unidadId=" + unidadOjo + "&soloGenerales=true&q=" + tag + "&page=1&size=1&sort=titulo,asc"), 200);
        assertThat(g0.required("totalElements").asInt()).isEqualTo(2);
        assertThat(g0.required("items").get(0).required("titulo").asText()).isEqualTo(tag + " General Ojo 01");
        assertThat(g1.required("items").get(0).required("titulo").asText()).isEqualTo(tag + " General Ojo 02");
    }

    @Test
    void migracionesV16YV17CompatiblesDesdeV15PreservanCursoAnterior() {
        String esquema = "prueba_upgrade_v15_v16";
        sql.execute("drop schema if exists " + esquema + " cascade");
        sql.execute("create schema " + esquema);
        try {
            // 1. Migrar esquema aislado exactamente hasta V15.
            Flyway.configure()
                    .dataSource(dataSource)
                    .schemas(esquema)
                    .defaultSchema(esquema)
                    .locations("classpath:db/migration")
                    .target("15")
                    .load()
                    .migrate();

            // 2. Poblar datos preexistentes en V15 incluyendo solicitud auditada + solicitud legada sin auditoria_admin.
            UUID usrAdmin = UUID.randomUUID();
            UUID usrEst = UUID.randomUUID();
            UUID solAuditada = UUID.randomUUID();
            UUID solLegada = UUID.randomUUID();
            Timestamp ahora = Timestamp.from(Instant.now());

            sql.update("insert into " + esquema + ".usuario(id, email_normalizado, nombre, password_hash, estado) values (?, 'admin@v15.test', 'Admin V15', '$2a$10$hashsinteticov15', 'ACTIVO')", usrAdmin);
            sql.update("insert into " + esquema + ".usuario(id, email_normalizado, nombre, password_hash, estado) values (?, 'est@v15.test', 'Est V15', '$2a$10$hashsinteticov15', 'ACTIVO')", usrEst);
            UUID cursoLegado = UUID.randomUUID();
            sql.update("insert into " + esquema + ".curso(id, docente_usuario_id, nombre, descripcion, estado, creado_en, actualizado_en, actualizado_por) values (?, ?, 'Curso V15', 'Curso anterior', 'BORRADOR', ?, ?, ?)",
                    cursoLegado, usrAdmin, ahora, ahora, usrAdmin);
            sql.update("insert into " + esquema + ".perfil_estudiante(usuario_id) values (?)", usrEst);

            sql.update("insert into " + esquema + ".solicitud_docente(id, solicitante_id, institucion, motivo, correo_institucional, estado, creado_en, decidido_por, decidido_en, motivo_decision, version) values (?, ?, 'Institución A', 'Motivo', 'a@v15.test', 'APROBADA', ?, ?, ?, 'Ok', 1)",
                    solAuditada, usrEst, ahora, usrAdmin, ahora);
            sql.update("insert into " + esquema + ".auditoria_admin(id, actor_usuario_id, accion, recurso_tipo, recurso_id, recurso_nombre, estado_anterior, estado_nuevo, observacion, ocurrido_en) values (?, ?, 'SOLICITUD_APROBADA', 'SOLICITUD_DOCENTE', ?, 'Est V15 · Institución A', 'PENDIENTE', 'APROBADA', 'Ok', ?)",
                    UUID.randomUUID(), usrAdmin, solAuditada, ahora);

            sql.update("insert into " + esquema + ".solicitud_docente(id, solicitante_id, institucion, motivo, correo_institucional, estado, creado_en, decidido_por, decidido_en, motivo_decision, version) values (?, ?, 'Institución Legada', 'Motivo', 'b@v15.test', 'RECHAZADA', ?, ?, ?, 'Incompleto', 1)",
                    solLegada, usrEst, ahora, usrAdmin, ahora);
            sql.update("insert into " + esquema + ".auditoria_recuperacion_admin(id, usuario_id, operador, recuperado_en) values (?, ?, 'op-v15', ?)",
                    UUID.randomUUID(), usrAdmin, ahora);
            sql.update("insert into " + esquema + ".auditoria_papelera_curso(id, curso_id, docente_usuario_id, curso_nombre, accion, actor_usuario_id, ocurrido_en, detalle) values (?, ?, ?, 'Curso V15', 'ENVIADO_PAPELERA', ?, ?, 'Baja lógica')",
                    UUID.randomUUID(), UUID.randomUUID(), usrEst, usrEst, ahora);

            // 3. Aplicar migración incremental V15 -> V16 sobre datos existentes.
            var resultadoV16 = Flyway.configure()
                    .dataSource(dataSource)
                    .schemas(esquema)
                    .defaultSchema(esquema)
                    .locations("classpath:db/migration")
                    .load()
                    .migrate();
            assertThat(resultadoV16.migrationsExecuted).isEqualTo(12);
            assertThat(sql.queryForObject("select version_regla_educativa from " + esquema + ".curso where id = ?",
                    Integer.class, cursoLegado)).isEqualTo(1);

            // 4. Comprobar integridad y validez de los 6 índices añadidos en V16.
            List<String> indicesValidos = sql.queryForList("""
                    select c.relname
                    from pg_index i
                    join pg_class c on c.oid = i.indexrelid
                    join pg_namespace n on n.oid = c.relnamespace
                    where n.nspname = ? and i.indisvalid = true
                    """, String.class, esquema);
            assertThat(indicesValidos).contains(
                    "ix_recurso_educativo_papelera_admin",
                    "ix_recurso_educativo_videos_publicados",
                    "ix_recurso_educativo_ficha_curso_pub",
                    "ix_solicitud_docente_decididas",
                    "ix_auditoria_recuperacion_fecha",
                    "ix_auditoria_admin_recurso_id");

            // 5. Verificar unicidad de IDs y ausencia de duplicados entre auditoria_admin y solicitud_docente.
            Integer totalFilas = sql.queryForObject("select count(*) from " + esquema + ".v_auditoria_consolidada", Integer.class);
            Integer idsDistintos = sql.queryForObject("select count(distinct id) from " + esquema + ".v_auditoria_consolidada", Integer.class);
            assertThat(totalFilas).isEqualTo(4);
            assertThat(idsDistintos).isEqualTo(4);

            Integer ocurrenciasAuditada = sql.queryForObject(
                    "select count(*) from " + esquema + ".v_auditoria_consolidada where recurso_id = ?",
                    Integer.class, solAuditada);
            assertThat(ocurrenciasAuditada).isEqualTo(1);

            List<String> fuentes = sql.queryForList("select fuente from " + esquema + ".v_auditoria_consolidada", String.class);
            assertThat(fuentes).containsExactlyInAnyOrder(
                    "AUDITORIA_ADMIN", "SOLICITUD_DOCENTE", "AUDITORIA_RECUPERACION", "AUDITORIA_PAPELERA_CURSO");

            // 6. Verificar carácter estrictamente de solo lectura en PostgreSQL, JPA y Repository.
            assertThatThrownBy(() -> sql.update("delete from " + esquema + ".v_auditoria_consolidada"))
                    .isInstanceOf(DataAccessException.class);
            assertThat(AuditoriaConsolidada.class.isAnnotationPresent(Immutable.class)).isTrue();
            List<String> metodosRepo = Arrays.stream(AuditoriaConsolidadaRepository.class.getMethods())
                    .map(Method::getName)
                    .toList();
            assertThat(metodosRepo).noneMatch(m -> m.startsWith("save") || m.startsWith("delete"));
        } finally {
            sql.execute("drop schema if exists " + esquema + " cascade");
        }
    }

    private JsonNode crearVideoAdminOpcional(
            NavegadorDePrueba admin, String titulo, UUID unidadId, UUID modeloId, UUID estructuraId, boolean publicar)
            throws Exception {
        Map<String, Object> carga = new HashMap<>();
        carga.put("titulo", titulo);
        carga.put("descripcion", "Video educativo de prueba para paginación.");
        carga.put("unidadId", unidadId.toString());
        UUID modeloCreacion = modeloId != null ? modeloId : UUID.fromString("00000000-0000-0000-0000-000000000101");
        carga.put("modeloId", modeloCreacion.toString());
        carga.put("urlExterna", "https://youtu.be/dQw4w9WgXcQ");
        carga.put("fuente", "Canal Anatómico Sintético");
        carga.put("licencia", "CC BY 4.0");
        carga.put("publicar", publicar);
        carga.put("version", 0);
        JsonNode creado = admin.json(admin.post("/api/admin/videos", carga), 201);
        if (estructuraId != null || modeloId == null) {
            sql.update("update video_educativo set estructura_id = ?, modelo_id = ? where id = ?::uuid",
                    estructuraId, modeloId, creado.required("id").asText());
        }
        return creado;
    }

    private boolean contienePaginacionSql(List<String> sentencias, String tabla) {
        return sentencias.stream()
                .map(s -> s.toLowerCase(Locale.ROOT))
                .anyMatch(s -> s.contains(tabla) && (s.contains("fetch first") || s.contains("limit") || s.contains("offset")));
    }

    private NavegadorDePrueba sesionAdmin() throws Exception {
        var cuenta = new Cuenta(adminId, ADMIN_EMAIL, ADMIN_PASSWORD, navegador());
        autenticar(cuenta);
        return cuenta.sesion();
    }

    private void autenticarContextoAdmin() {
        var auth = new UsernamePasswordAuthenticationToken(
                adminId.toString(), null, List.of(new SimpleGrantedAuthority("ADMIN")));
        SecurityContextHolder.getContext().setAuthentication(auth);
    }

    private Cuenta crearDocenteAprobado() throws Exception {
        Cuenta cuenta = registrar();
        sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'DOCENTE') on conflict do nothing", cuenta.id());
        autenticar(cuenta);
        return cuenta;
    }

    private UUID crearYPublicarCurso(Cuenta docente, String nombre) throws Exception {
        JsonNode curso = docente.sesion().json(docente.sesion().post("/api/docente/cursos", Map.of(
                "nombre", nombre,
                "descripcion", "Descripción de curso para pruebas de paginación.",
                "duracionSemanas", 4,
                "seleccionesAnatomicas", List.of(),
                "version", 0)), 201);
        UUID cursoId = UUID.fromString(curso.required("id").asText());
        sql.update("update curso set version_regla_educativa = 1 where id = ?", cursoId);
        docente.sesion().json(docente.sesion().cambiar("PATCH", "/api/docente/cursos/" + cursoId + "/estado",
                Map.of("estado", "PUBLICADO", "version", 0)), 200);
        return cursoId;
    }

    private JsonNode crearFicha(Cuenta docente, UUID inscripcionId, String titulo, String contenido, boolean publicar)
            throws Exception {
        Map<String, Object> cuerpo = new HashMap<>();
        cuerpo.put("titulo", titulo);
        cuerpo.put("contenido", contenido);
        cuerpo.put("publicar", publicar);
        return docente.sesion().json(
                docente.sesion().post("/api/docente/estudiantes/" + inscripcionId + "/fichas", cuerpo), 201);
    }

    private JsonNode crearVideoAdmin(
            NavegadorDePrueba admin, String titulo, UUID unidadId, UUID modeloId, UUID estructuraId, boolean publicar)
            throws Exception {
        JsonNode creado = admin.json(admin.post("/api/admin/videos", Map.of(
                "titulo", titulo,
                "descripcion", "Video educativo de prueba para paginación.",
                "unidadId", unidadId.toString(),
                "modeloId", modeloId.toString(),
                "urlExterna", "https://youtu.be/dQw4w9WgXcQ",
                "fuente", "Canal Anatómico Sintético",
                "licencia", "CC BY 4.0",
                "publicar", publicar,
                "version", 0)), 201);
        sql.update("update video_educativo set estructura_id = ? where id = ?::uuid", estructuraId, creado.required("id").asText());
        return creado;
    }
}
