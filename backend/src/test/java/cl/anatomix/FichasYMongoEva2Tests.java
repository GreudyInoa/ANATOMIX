package cl.anatomix;

import cl.anatomix.entity.EventoExploracionDocument;
import cl.anatomix.repository.mongo.EventoExploracionRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.IndexInfo;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.MongoDBContainer;
import org.testcontainers.junit.jupiter.Container;

import static org.assertj.core.api.Assertions.assertThat;

class FichasYMongoEva2Tests extends PruebasHttp {
    @Container
    static final MongoDBContainer MONGO = new MongoDBContainer("mongo:8.0")
            .withLabel("cl.anatomix.proyecto", "ANATOMIX")
            .withLabel("cl.anatomix.uso", "pruebas-i12-mongo");

    @DynamicPropertySource
    static void configurarMongoReal(DynamicPropertyRegistry registro) {
        registro.add("spring.data.mongodb.uri",
                () -> MONGO.getConnectionString()
                        + "/anatomix_prueba?connectTimeoutMS=450&socketTimeoutMS=650&serverSelectionTimeoutMS=900&heartbeatFrequencyMS=500");
    }

    @Autowired
    EventoExploracionRepository eventosMongo;

    @Autowired
    MongoTemplate mongoTemplate;

    @Test
    void crudCompletoFichasAsignadasPermisosValidacionVersionYRestauracionABorrador() throws Exception {
        var anonimo = navegador();

        Cuenta docenteA = crearDocenteAprobado();
        Cuenta docenteB = crearDocenteAprobado();
        Cuenta estudianteA = registrar();
        autenticar(estudianteA);
        Cuenta estudianteB = registrar();
        autenticar(estudianteB);

        UUID unidadOjoId = sql.queryForObject(
                "select id from unidad_anatomica where slug = 'ojo-humano'", UUID.class);
        UUID estructuraCorneaId = sql.queryForObject(
                "select e.id from estructura_anatomica e join modelo_anatomico m on m.id = e.modelo_id "
                        + "where m.unidad_id = ? limit 1", UUID.class, unidadOjoId);

        JsonNode cursoA = docenteA.sesion().json(docenteA.sesion().post("/api/docente/cursos", Map.of(
                "nombre", "Oftalmología Escolar 1M",
                "descripcion", "Curso privado del docente A.",
                "duracionSemanas", 4,
                "seleccionesAnatomicas", List.of(),
                "version", 0)), 201);
        UUID cursoAId = UUID.fromString(cursoA.required("id").asText());
        sql.update("update curso set version_regla_educativa = 1 where id = ?", cursoAId);
        docenteA.sesion().json(docenteA.sesion().cambiar("PATCH", "/api/docente/cursos/" + cursoAId + "/estado",
                Map.of("estado", "PUBLICADO", "version", 0)), 200);
        String codigoA = docenteA.sesion().json(docenteA.sesion().get("/api/docente/cursos/" + cursoAId + "/invitacion"), 200)
                .required("codigo").asText();

        UUID inscripcionAId = UUID.fromString(estudianteA.sesion().json(
                estudianteA.sesion().post("/api/me/inscripciones", Map.of("codigo", codigoA)), 201)
                .required("inscripcionId").asText());
        estudianteB.sesion().json(
                estudianteB.sesion().post("/api/me/inscripciones", Map.of("codigo", codigoA)), 201);

        JsonNode cursoB = docenteB.sesion().json(docenteB.sesion().post("/api/docente/cursos", Map.of(
                "nombre", "Curso Ajeno Docente B",
                "descripcion", "Curso privado del docente B.",
                "duracionSemanas", 3,
                "seleccionesAnatomicas", List.of(),
                "version", 0)), 201);
        UUID cursoBId = UUID.fromString(cursoB.required("id").asText());
        sql.update("update curso set version_regla_educativa = 1 where id = ?", cursoBId);
        docenteB.sesion().json(docenteB.sesion().cambiar("PATCH", "/api/docente/cursos/" + cursoBId + "/estado",
                Map.of("estado", "PUBLICADO", "version", 0)), 200);
        String codigoB = docenteB.sesion().json(docenteB.sesion().get("/api/docente/cursos/" + cursoBId + "/invitacion"), 200)
                .required("codigo").asText();
        UUID inscripcionCursoBId = UUID.fromString(estudianteA.sesion().json(
                estudianteA.sesion().post("/api/me/inscripciones", Map.of("codigo", codigoB)), 201)
                .required("inscripcionId").asText());

        // Caso 14: rechazo de solicitudes anónimas.
        anonimo.problema(anonimo.get("/api/docente/estudiantes/" + inscripcionAId + "/fichas"), 401);
        anonimo.problema(anonimo.get("/api/me/cursos/" + cursoAId + "/fichas"), 401);

        // Caso 8: docente A intenta crear ficha para inscripción del curso de docente B -> 403.
        docenteA.sesion().problema(docenteA.sesion().post(
                "/api/docente/estudiantes/" + inscripcionCursoBId + "/fichas", Map.of(
                        "titulo", "Intento sobre curso ajeno",
                        "contenido", "<p>Contenido de prueba suficiente para validar longitud.</p>",
                        "publicar", true)), 403);

        // Caso 4: validación Bean Validation + @ContenidoEducativoValido (título vacío o HTML vacío tras sanitización -> 400).
        JsonNode falloValidacion = docenteA.sesion().problema(docenteA.sesion().post(
                "/api/docente/estudiantes/" + inscripcionAId + "/fichas", Map.of(
                        "titulo", "ab",
                        "contenido", "<p><br></p><script>alert('xss')</script>",
                        "publicar", false)), 400);
        assertThat(falloValidacion.path("fieldErrors").isArray()).isTrue();
        assertThat(falloValidacion.path("fieldErrors").size()).isGreaterThanOrEqualTo(2);

        // Caso 1: docente A crea ficha en BORRADOR a nombre de estudiante A inscrito en su curso.
        Map<String, Object> cargaCrear = new HashMap<>();
        cargaCrear.put("titulo", "Síntesis de refracción en córnea");
        cargaCrear.put("contenido",
                "<p onclick=\"evil()\">La <strong>córnea</strong> aporta el mayor poder refractivo ocular.</p>"
                        + "<script>steal()</script><ul><li> Epitelio anterior </li></ul>");
        cargaCrear.put("unidadId", unidadOjoId);
        cargaCrear.put("estructuraId", estructuraCorneaId);
        cargaCrear.put("publicar", false);

        JsonNode creada = docenteA.sesion().json(docenteA.sesion().post(
                "/api/docente/estudiantes/" + inscripcionAId + "/fichas", cargaCrear), 201);
        UUID fichaId = UUID.fromString(creada.required("id").asText());
        assertThat(creada.required("estado").asText()).isEqualTo("BORRADOR");
        assertThat(creada.required("docenteId").asText()).isEqualTo(docenteA.id().toString());
        assertThat(creada.required("titularUsuarioId").asText()).isEqualTo(estudianteA.id().toString());
        assertThat(creada.required("docenteId").asText()).isNotEqualTo(creada.required("titularUsuarioId").asText());
        assertThat(creada.required("contenido").asText())
                .contains("<strong>córnea</strong>")
                .doesNotContain("<script")
                .doesNotContain("onclick");
        assertThat(creada.required("historial").size()).isEqualTo(1);
        assertThat(creada.required("historial").get(0).required("accion").asText()).isEqualTo("CREADA");

        // En estado BORRADOR el estudiante titular aún NO la ve.
        JsonNode listaBorradorEst = estudianteA.sesion().json(
                estudianteA.sesion().get("/api/me/cursos/" + cursoAId + "/fichas"), 200);
        assertThat(listaBorradorEst.required("items").size()).isZero();
        assertThat(listaBorradorEst.required("totalElements").asInt()).isZero();
        estudianteA.sesion().problema(
                estudianteA.sesion().get("/api/me/cursos/" + cursoAId + "/fichas/" + fichaId), 404);

        // Tampoco se mezcla con Mis apuntes privados del estudiante.
        JsonNode apuntesPrivados = estudianteA.sesion().json(estudianteA.sesion().get("/api/me/apuntes"), 200);
        assertThat(apuntesPrivados.required("totalElements").asInt()).isZero();

        // Caso 2: docente A consulta y edita su propia ficha.
        JsonNode consultadaDoc = docenteA.sesion().json(
                docenteA.sesion().get("/api/docente/fichas/" + fichaId), 200);
        long versionInicial = consultadaDoc.required("version").asLong();

        Map<String, Object> cargaEditar = new HashMap<>();
        cargaEditar.put("titulo", "Síntesis actualizada de córnea y cristalino");
        cargaEditar.put("contenido", "<p>Recuerda comparar el índice refractivo de <strong>córnea</strong> y <em>cristalino</em>.</p>");
        cargaEditar.put("unidadId", unidadOjoId);
        cargaEditar.put("estructuraId", estructuraCorneaId);
        cargaEditar.put("version", versionInicial);

        JsonNode editada = docenteA.sesion().json(
                docenteA.sesion().cambiar("PUT", "/api/docente/fichas/" + fichaId, cargaEditar), 200);
        long versionTrasEditar = editada.required("version").asLong();
        assertThat(versionTrasEditar).isGreaterThan(versionInicial);

        // Caso 3: conflicto optimista @Version -> 409 Conflict.
        docenteA.sesion().problema(
                docenteA.sesion().cambiar("PUT", "/api/docente/fichas/" + fichaId, cargaEditar), 409);

        // Caso 5: docente A publica la ficha; estudiante A la consulta en listado y detalle.
        JsonNode publicada = docenteA.sesion().json(docenteA.sesion().cambiar(
                "PATCH", "/api/docente/fichas/" + fichaId + "/publicacion",
                Map.of("publicar", true, "version", versionTrasEditar)), 200);
        assertThat(publicada.required("estado").asText()).isEqualTo("PUBLICADA");
        long versionPublicada = publicada.required("version").asLong();

        JsonNode listaEstA = estudianteA.sesion().json(
                estudianteA.sesion().get("/api/me/cursos/" + cursoAId + "/fichas"), 200);
        assertThat(listaEstA.required("items").size()).isEqualTo(1);
        assertThat(listaEstA.required("totalElements").asInt()).isEqualTo(1);
        assertThat(listaEstA.required("items").get(0).required("id").asText()).isEqualTo(fichaId.toString());

        JsonNode detalleEstA = estudianteA.sesion().json(
                estudianteA.sesion().get("/api/me/cursos/" + cursoAId + "/fichas/" + fichaId), 200);
        assertThat(detalleEstA.required("titulo").asText()).isEqualTo("Síntesis actualizada de córnea y cristalino");
        assertThat(detalleEstA.required("contenido").asText()).contains("<strong>córnea</strong>");

        // Caso 6: estudiante B (inscrito en el mismo curso) NO ve la ficha de estudiante A en listado y recibe 403 por ID directo.
        JsonNode listaEstB = estudianteB.sesion().json(
                estudianteB.sesion().get("/api/me/cursos/" + cursoAId + "/fichas"), 200);
        assertThat(listaEstB.required("items").size()).isZero();
        estudianteB.sesion().problema(
                estudianteB.sesion().get("/api/me/cursos/" + cursoAId + "/fichas/" + fichaId), 403);

        // Caso 7: estudiante A no puede modificar, crear ni eliminar fichas docentes -> 403.
        estudianteA.sesion().problema(estudianteA.sesion().cambiar(
                "PUT", "/api/docente/fichas/" + fichaId, Map.of(
                        "titulo", "Intento estudiantil",
                        "contenido", "<p>Intento no autorizado de modificar ficha.</p>",
                        "version", versionPublicada)), 403);
        estudianteA.sesion().problema(estudianteA.sesion().cambiar(
                "DELETE", "/api/docente/fichas/" + fichaId + "?version=" + versionPublicada, Map.of()), 403);

        // Caso 9: docente B intenta consultar, editar y eliminar ficha creada por docente A -> 403.
        docenteB.sesion().problema(docenteB.sesion().get("/api/docente/fichas/" + fichaId), 403);
        docenteB.sesion().problema(docenteB.sesion().cambiar(
                "PUT", "/api/docente/fichas/" + fichaId, Map.of(
                        "titulo", "Intento docente ajeno",
                        "contenido", "<p>Contenido ajeno no permitido.</p>",
                        "version", versionPublicada)), 403);
        docenteB.sesion().problema(docenteB.sesion().cambiar(
                "DELETE", "/api/docente/fichas/" + fichaId + "?version=" + versionPublicada, Map.of()), 403);

        // Caso 10: eliminación lógica de ficha por docente A -> desaparece de activas y vista estudiantil, entra a papelera de fichas.
        var eliminadaResp = docenteA.sesion().cambiar(
                "DELETE", "/api/docente/fichas/" + fichaId + "?version=" + versionPublicada, Map.of());
        assertThat(eliminadaResp.statusCode()).isEqualTo(204);

        assertThat(docenteA.sesion().json(
                docenteA.sesion().get("/api/docente/estudiantes/" + inscripcionAId + "/fichas"), 200)
                .required("items").size()).isZero();
        JsonNode papeleraDoc = docenteA.sesion().json(
                docenteA.sesion().get("/api/docente/estudiantes/" + inscripcionAId + "/fichas/papelera"), 200);
        assertThat(papeleraDoc.required("items").size()).isEqualTo(1);
        long versionEliminada = papeleraDoc.required("items").get(0).required("version").asLong();

        assertThat(estudianteA.sesion().json(
                estudianteA.sesion().get("/api/me/cursos/" + cursoAId + "/fichas"), 200)
                .required("items").size()).isZero();
        estudianteA.sesion().problema(
                estudianteA.sesion().get("/api/me/cursos/" + cursoAId + "/fichas/" + fichaId), 404);

        // Docente B tampoco puede restaurar ficha ajena -> 403.
        docenteB.sesion().problema(docenteB.sesion().post(
                "/api/docente/fichas/" + fichaId + "/restaurar", Map.of("version", versionEliminada)), 403);

        // Caso 11: restauración regresa estrictamente a BORRADOR (nunca se republica sola).
        JsonNode restaurada = docenteA.sesion().json(docenteA.sesion().post(
                "/api/docente/fichas/" + fichaId + "/restaurar", Map.of("version", versionEliminada)), 200);
        assertThat(restaurada.required("estado").asText()).isEqualTo("BORRADOR");
        assertThat(restaurada.get("eliminadoEn").isNull()).isTrue();
        assertThat(estudianteA.sesion().json(
                estudianteA.sesion().get("/api/me/cursos/" + cursoAId + "/fichas"), 200)
                .required("items").size()).isZero();
        assertThat(restaurada.required("historial").get(0).required("accion").asText())
                .isEqualTo("RESTAURADA_BORRADOR");
    }

    @Test
    void persistenciaEventosMongoValidacionesIndisponibilidadControladaYRecuperacion() throws Exception {
        var anonimo = navegador();
        Cuenta estudiante = registrar();
        autenticar(estudiante);

        UUID unidadOjoId = sql.queryForObject(
                "select id from unidad_anatomica where slug = 'ojo-humano'", UUID.class);
        UUID sesionExploracionId = UUID.randomUUID();

        // Caso 14: rechazo anónimo en endpoint de eventos de exploración (con CSRF válido devuelve 401; sin CSRF devuelve 403).
        anonimo.problema(anonimo.post("/api/exploracion/eventos", Map.of(
                "eventoId", UUID.randomUUID(),
                "sesionExploracionId", sesionExploracionId,
                "unidadId", unidadOjoId,
                "organoSlug", "ojo",
                "tipoEvento", "INICIO_EXPLORACION")), 403);
        anonimo.renovarCsrf();
        anonimo.problema(anonimo.post("/api/exploracion/eventos", Map.of(
                "eventoId", UUID.randomUUID(),
                "sesionExploracionId", sesionExploracionId,
                "unidadId", unidadOjoId,
                "organoSlug", "ojo",
                "tipoEvento", "INICIO_EXPLORACION")), 401);

        // Caso 13: rechazo de eventos inválidos (metadato sensible/no permitido, estructura inexistente, tipo inválido, curso sin acceso).
        estudiante.sesion().problema(estudiante.sesion().post("/api/exploracion/eventos", Map.of(
                "eventoId", UUID.randomUUID(),
                "sesionExploracionId", sesionExploracionId,
                "unidadId", unidadOjoId,
                "organoSlug", "ojo",
                "tipoEvento", "INICIO_EXPLORACION",
                "metadatos", Map.of("email", "dato-personal@example.invalid"))), 400);

        estudiante.sesion().problema(estudiante.sesion().post("/api/exploracion/eventos", Map.of(
                "eventoId", UUID.randomUUID(),
                "sesionExploracionId", sesionExploracionId,
                "unidadId", unidadOjoId,
                "organoSlug", "ojo",
                "estructuraMeshKey", "malla_inventada",
                "tipoEvento", "SELECCION_ESTRUCTURA")), 400);

        estudiante.sesion().problema(estudiante.sesion().post("/api/exploracion/eventos", Map.of(
                "eventoId", UUID.randomUUID(),
                "sesionExploracionId", sesionExploracionId,
                "unidadId", unidadOjoId,
                "organoSlug", "ojo",
                "tipoEvento", "EVENTO_INEXISTENTE")), 400);

        estudiante.sesion().problema(estudiante.sesion().post("/api/exploracion/eventos", Map.of(
                "eventoId", UUID.randomUUID(),
                "sesionExploracionId", sesionExploracionId,
                "unidadId", unidadOjoId,
                "organoSlug", "ojo",
                "cursoId", UUID.randomUUID(),
                "tipoEvento", "INICIO_EXPLORACION")), 403);

        // Caso 12: persistencia real en MongoDB, usuarioId asignado desde sesión, deduplicación idempotente e índices creados.
        UUID eventoId = UUID.randomUUID();
        Map<String, Object> eventoValido = Map.of(
                "eventoId", eventoId,
                "sesionExploracionId", sesionExploracionId,
                "unidadId", unidadOjoId,
                "organoSlug", "ojo",
                "modeloVersion", "1.1.0-review",
                "estructuraMeshKey", "cornea",
                "tipoEvento", "SELECCION_ESTRUCTURA",
                "metadatos", Map.of(
                        "modoVisual", "corte",
                        "aislada", false,
                        "origenSeleccion", "escena3d"));

        JsonNode guardado = estudiante.sesion().json(
                estudiante.sesion().post("/api/exploracion/eventos", eventoValido), 201);
        assertThat(guardado.required("eventoId").asText()).isEqualTo(eventoId.toString());
        assertThat(guardado.required("duplicado").asBoolean()).isFalse();

        // Reenvío del mismo eventoId -> 200 OK idempotente sin duplicar documento.
        JsonNode reenvio = estudiante.sesion().json(
                estudiante.sesion().post("/api/exploracion/eventos", eventoValido), 200);
        assertThat(reenvio.required("duplicado").asBoolean()).isTrue();

        EventoExploracionDocument docEnMongo = eventosMongo.findByEventoId(eventoId.toString()).orElseThrow();
        assertThat(docEnMongo.getUsuarioId()).isEqualTo(estudiante.id().toString());
        assertThat(docEnMongo.getSesionExploracionId()).isEqualTo(sesionExploracionId.toString());
        assertThat(docEnMongo.getEstructuraMeshKey()).isEqualTo("cornea");
        assertThat(docEnMongo.getMetadatos()).containsEntry("modoVisual", "corte");

        Set<String> nombresIndices = mongoTemplate.indexOps(EventoExploracionDocument.class).getIndexInfo()
                .stream()
                .map(IndexInfo::getName)
                .collect(Collectors.toSet());
        assertThat(nombresIndices).contains(
                "ux_evento_exploracion_evento_id",
                "ix_evento_exploracion_unidad_fecha",
                "ix_evento_exploracion_usuario_fecha",
                "ix_evento_exploracion_sesion_fecha");

        // Caso 15: prueba controlada de indisponibilidad de MongoDB (pausa real del contenedor Mongo 8.0).
        String containerId = MONGO.getContainerId();
        MONGO.getDockerClient().pauseContainerCmd(containerId).exec();
        try {
            JsonNode problema503 = estudiante.sesion().problema(
                    estudiante.sesion().post("/api/exploracion/eventos", Map.of(
                            "eventoId", UUID.randomUUID(),
                            "sesionExploracionId", sesionExploracionId,
                            "unidadId", unidadOjoId,
                            "organoSlug", "ojo",
                            "tipoEvento", "CAMBIO_MODO_VISUAL",
                            "metadatos", Map.of("modoVisual", "capas"))), 503);
            assertThat(problema503.path("code").asText()).isEqualTo("SERVICIO_DOCUMENTAL_NO_DISPONIBLE");

            // Mientras MongoDB está caído, la sesión HTTP y PostgreSQL (estado, perfil, apuntes) continúan 100 % operativos.
            estudiante.sesion().json(estudiante.sesion().get("/api/estado"), 200);
            JsonNode perfilSigueActivo = estudiante.sesion().json(estudiante.sesion().get("/api/auth/me"), 200);
            assertThat(perfilSigueActivo.required("usuarioId").asText()).isEqualTo(estudiante.id().toString());
            estudiante.sesion().json(estudiante.sesion().post("/api/me/apuntes", Map.of(
                    "titulo", "Apunte guardado con MongoDB detenido",
                    "contenido", "<p>PostgreSQL sigue operativo sin degradación.</p>")), 201);
        } finally {
            MONGO.getDockerClient().unpauseContainerCmd(containerId).exec();
        }

        Thread.sleep(600);

        // Tras restablecer MongoDB, los nuevos eventos vuelven a persistirse con normalidad (201).
        UUID eventoPostRecuperacion = UUID.randomUUID();
        estudiante.sesion().json(estudiante.sesion().post("/api/exploracion/eventos", Map.of(
                "eventoId", eventoPostRecuperacion,
                "sesionExploracionId", sesionExploracionId,
                "unidadId", unidadOjoId,
                "organoSlug", "ojo",
                "tipoEvento", "FIN_EXPLORACION",
                "metadatos", Map.of("duracionSegundos", 42))), 201);
        assertThat(eventosMongo.findByEventoId(eventoPostRecuperacion.toString())).isPresent();
    }

    private Cuenta crearDocenteAprobado() throws Exception {
        Cuenta cuenta = registrar();
        sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'DOCENTE') on conflict do nothing", cuenta.id());
        autenticar(cuenta);
        return cuenta;
    }
}
