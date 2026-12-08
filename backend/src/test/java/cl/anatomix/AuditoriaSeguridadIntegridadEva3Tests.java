package cl.anatomix;

import cl.anatomix.config.MaterialesCursoProperties;
import cl.anatomix.dto.ArchivoCursoMetaIn;
import cl.anatomix.dto.IntentoActividadIn;
import cl.anatomix.entity.EstadoSolicitud;
import cl.anatomix.security.UsuarioDeAcceso;
import cl.anatomix.service.ActividadService;
import cl.anatomix.service.CursoService;
import cl.anatomix.service.IdentidadService;
import cl.anatomix.service.ProvisionAdminService;
import cl.anatomix.service.RecursoCursoService;
import cl.anatomix.service.SolicitudDocenteService;
import com.fasterxml.jackson.databind.JsonNode;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.support.TransactionTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AuditoriaSeguridadIntegridadEva3Tests extends PruebasHttp {
    private static final String ADMIN_EMAIL = correoNuevo();
    private static final String ADMIN_PASSWORD = UUID.randomUUID().toString();
    private static UUID adminId;

    @Autowired
    IdentidadService identidadService;

    @Autowired
    SolicitudDocenteService solicitudService;

    @Autowired
    CursoService cursoService;

    @Autowired
    ActividadService actividadService;

    @Autowired
    RecursoCursoService recursoCursoService;

    @Autowired
    MaterialesCursoProperties materialesProperties;

    @Autowired
    TransactionTemplate txTemplate;

    @BeforeAll
    static void provisionarAdmin(@Autowired ProvisionAdminService provision) {
        adminId = provision.provisionar(ADMIN_EMAIL, ADMIN_PASSWORD);
    }

    private NavegadorDePrueba sesionAdmin() throws Exception {
        var cuenta = new Cuenta(adminId, ADMIN_EMAIL, ADMIN_PASSWORD, navegador());
        autenticar(cuenta);
        return cuenta.sesion();
    }

    private Cuenta crearDocente() throws Exception {
        Cuenta cuenta = registrar();
        sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'DOCENTE') on conflict do nothing", cuenta.id());
        autenticar(cuenta);
        return cuenta;
    }

    private UUID crearYPublicarCurso(Cuenta docente, String nombre) throws Exception {
        JsonNode curso = docente.sesion().json(docente.sesion().post("/api/docente/cursos", Map.of(
                "nombre", nombre,
                "descripcion", "Curso de auditoría EVA3.",
                "duracionSemanas", 4,
                "seleccionesAnatomicas", List.of(),
                "version", 0)), 201);
        UUID cursoId = UUID.fromString(curso.required("id").asText());
        sql.update("update curso set version_regla_educativa = 1 where id = ?", cursoId);
        docente.sesion().json(docente.sesion().cambiar("PATCH", "/api/docente/cursos/" + cursoId + "/estado",
                Map.of("estado", "PUBLICADO", "version", 0)), 200);
        return cursoId;
    }

    @Test
    void endpointLegadoActividadesAlineadoConMotorUnificadoEnVfAlternativasYSeleccionMultiple() throws Exception {
        Cuenta docente = crearDocente();
        Cuenta estParcial = registrar();
        autenticar(estParcial);
        Cuenta estCompleto = registrar();
        autenticar(estCompleto);

        // Actividad de 2 preguntas (antes rechazada por @Size(min=3,max=3)): V/F + Alternativas múltiple.
        Map<String, Object> cargaMixta = Map.of(
                "titulo", "Actividad mixta V/F y múltiple EVA3",
                "descripcion", "Comprueba alineación exacta con MotorPreguntasService.",
                "tipoPractica", "MIXTA",
                "version", 0,
                "preguntas", List.of(
                        Map.of(
                                "tipo", "VERDADERO_FALSO",
                                "enunciado", "La córnea es transparente y avascular.",
                                "explicacion", "La córnea carece de vasos sanguíneos para mantener transparencia.",
                                "puntos", new BigDecimal("2.00"),
                                "seleccionMultiple", false,
                                "opciones", List.of(
                                        Map.of("texto", "Verdadero", "correcta", true),
                                        Map.of("texto", "Falso", "correcta", false))),
                        Map.of(
                                "tipo", "ALTERNATIVAS",
                                "enunciado", "Selecciona los dos medios transparentes refractivos del ojo.",
                                "explicacion", "Tanto la córnea como el cristalino refractan la luz.",
                                "puntos", new BigDecimal("4.00"),
                                "seleccionMultiple", true,
                                "opciones", List.of(
                                        Map.of("texto", "Córnea", "correcta", true),
                                        Map.of("texto", "Cristalino", "correcta", true),
                                        Map.of("texto", "Esclerótica", "correcta", false),
                                        Map.of("texto", "Nervio óptico", "correcta", false)))));

        JsonNode creada = docente.sesion().json(docente.sesion().post("/api/docente/actividades", cargaMixta), 201);
        UUID actividadId = UUID.fromString(creada.required("id").asText());
        docente.sesion().json(docente.sesion().cambiar("PATCH", "/api/docente/actividades/" + actividadId + "/publicacion",
                Map.of("version", creada.required("version").asLong(), "publicada", true)), 200);

        // Verifica que publicar() actualiza actualizado_por con el docente actor.
        assertThat(sql.queryForObject("select actualizado_por from recurso_educativo where id = ?",
                UUID.class, actividadId)).isEqualTo(docente.id());

        JsonNode publica = estParcial.sesion().json(estParcial.sesion().get("/api/actividades/" + actividadId), 200);
        assertThat(publica.path("preguntas")).hasSize(2);
        assertThat(publica.toString()).doesNotContain("\"correcta\":true");

        JsonNode pVf = publica.path("preguntas").get(0);
        JsonNode pMult = publica.path("preguntas").get(1);
        String idVf = pVf.required("id").asText();
        String opVerdadero = pVf.path("opciones").get(0).required("id").asText();
        String idMult = pMult.required("id").asText();
        String opCornea = pMult.path("opciones").get(0).required("id").asText();
        String opCristalino = pMult.path("opciones").get(1).required("id").asText();

        // Puntuación parcial proporcional (política 2): marcar 1 de 2 correctas en 4 pts otorga 2.00 pts (sin marcarla como exacta).
        JsonNode intentoParcial = estParcial.sesion().json(estParcial.sesion().post(
                "/api/actividades/" + actividadId + "/intentos",
                Map.of("respuestas", List.of(
                        Map.of("preguntaId", idVf, "opcionId", opVerdadero),
                        Map.of("preguntaId", idMult, "opcionId", opCornea)))), 201);
        assertThat(intentoParcial.required("puntaje").decimalValue()).isEqualByComparingTo("4.00");
        assertThat(intentoParcial.required("maximo").decimalValue()).isEqualByComparingTo("6.00");
        assertThat(intentoParcial.path("respuestas").get(0).path("correcta").asBoolean()).isTrue();
        assertThat(intentoParcial.path("respuestas").get(1).path("correcta").asBoolean()).isFalse();
        assertThat(intentoParcial.path("respuestas").get(1).path("puntos").decimalValue()).isEqualByComparingTo("2.00");
        assertThat(intentoParcial.path("respuestas").get(1).path("opcionesCorrectasIds"))
                .extracting(JsonNode::asText)
                .containsExactly(opCornea, opCristalino);

        // Respuesta exacta con opcionIds múltiples -> puntaje completo y consistencia con EvaluacionIntentoService.
        JsonNode intentoCompleto = estCompleto.sesion().json(estCompleto.sesion().post(
                "/api/actividades/" + actividadId + "/intentos",
                Map.of("respuestas", List.of(
                        Map.of("preguntaId", idVf, "opcionId", opVerdadero),
                        Map.of("preguntaId", idMult, "opcionIds", List.of(opCornea, opCristalino))))), 201);
        UUID intentoCompletoId = UUID.fromString(intentoCompleto.required("id").asText());
        assertThat(intentoCompleto.required("puntaje").decimalValue()).isEqualByComparingTo("6.00");
        assertThat(intentoCompleto.required("maximo").decimalValue()).isEqualByComparingTo("6.00");
        assertThat(sql.queryForObject("select puntaje_maximo from intento_actividad where id = ?",
                BigDecimal.class, intentoCompletoId)).isEqualByComparingTo("6.00");

        JsonNode resultadoUnificado = estCompleto.sesion().json(estCompleto.sesion().get(
                "/api/evaluaciones/" + actividadId + "/intentos/" + intentoCompletoId + "/resultado"), 200);
        assertThat(resultadoUnificado.required("puntajeObtenido").decimalValue()).isEqualByComparingTo("6.00");
        assertThat(resultadoUnificado.required("puntajeMaximo").decimalValue()).isEqualByComparingTo("6.00");
        assertThat(resultadoUnificado.required("porcentajeObtenido").decimalValue()).isEqualByComparingTo("100.00");

        // Doble entrega rechazada (409) y combinación inválida opcionId + opcionIds rechazada (400).
        estCompleto.sesion().problema(estCompleto.sesion().post(
                "/api/actividades/" + actividadId + "/intentos",
                Map.of("respuestas", List.of(
                        Map.of("preguntaId", idVf, "opcionId", opVerdadero),
                        Map.of("preguntaId", idMult, "opcionIds", List.of(opCornea, opCristalino))))), 409);

        Cuenta estInvalido = registrar();
        autenticar(estInvalido);
        estInvalido.sesion().problema(estInvalido.sesion().post(
                "/api/actividades/" + actividadId + "/intentos",
                Map.of("respuestas", List.of(
                        Map.of("preguntaId", idVf, "opcionId", opVerdadero, "opcionIds", List.of(opVerdadero)),
                        Map.of("preguntaId", idMult, "opcionIds", List.of(opCornea, opCristalino))))), 400);

        // Rechaza opción perteneciente a otra pregunta de la misma actividad -> 400.
        estInvalido.sesion().problema(estInvalido.sesion().post(
                "/api/actividades/" + actividadId + "/intentos",
                Map.of("respuestas", List.of(
                        Map.of("preguntaId", idVf, "opcionId", opCornea),
                        Map.of("preguntaId", idMult, "opcionIds", List.of(opCornea, opCristalino))))), 400);

        // Interacción legado -> moderno: con intentos ilimitados el moderno inicia intento #2 sin revelar soluciones antes de entregar.
        JsonNode intento2Moderno = estCompleto.sesion().json(estCompleto.sesion().post(
                "/api/evaluaciones/" + actividadId + "/intentos/iniciar", Map.of()), 201);
        assertThat(intento2Moderno.required("numeroIntento").asInt()).isEqualTo(2);
        assertThat(intento2Moderno.toString()).doesNotContain("\"correcta\":true", "vasos sanguíneos");

        // Interacción moderno INICIADO -> legado bloqueado con 409; tras entregar moderno -> legado sigue bloqueado con 409.
        Cuenta estModerno = registrar();
        autenticar(estModerno);
        JsonNode activoModerno = estModerno.sesion().json(estModerno.sesion().post(
                "/api/evaluaciones/" + actividadId + "/intentos/iniciar", Map.of()), 201);
        assertThat(activoModerno.toString()).doesNotContain("\"correcta\":true");
        estModerno.sesion().problema(estModerno.sesion().post(
                "/api/actividades/" + actividadId + "/intentos",
                Map.of("respuestas", List.of(
                        Map.of("preguntaId", idVf, "opcionId", opVerdadero),
                        Map.of("preguntaId", idMult, "opcionIds", List.of(opCornea, opCristalino))))), 409);

        String activoId = activoModerno.required("intentoId").asText();
        estModerno.sesion().json(estModerno.sesion().post(
                "/api/evaluaciones/" + actividadId + "/intentos/" + activoId + "/entregar",
                Map.of("version", activoModerno.required("version").asLong(), "respuestas", List.of(
                        Map.of("preguntaId", idVf, "opcionIds", List.of(opVerdadero)),
                        Map.of("preguntaId", idMult, "opcionIds", List.of(opCornea, opCristalino))))), 200);
        estModerno.sesion().problema(estModerno.sesion().post(
                "/api/actividades/" + actividadId + "/intentos",
                Map.of("respuestas", List.of(
                        Map.of("preguntaId", idVf, "opcionId", opVerdadero),
                        Map.of("preguntaId", idMult, "opcionIds", List.of(opCornea, opCristalino))))), 409);

        // Respeto del límite intentos_permitidos=1 en el mismo contexto tras entrega legada.
        sql.update("update actividad set intentos_permitidos = 1 where id = ?", actividadId);
        estParcial.sesion().problema(estParcial.sesion().post(
                "/api/evaluaciones/" + actividadId + "/intentos/iniciar", Map.of()), 409);

        // Concurrencia alternada entre mecanismo legado y moderno para el mismo usuario -> exactamente 1x 201 y 1x 409.
        Cuenta estCarrera = registrar();
        autenticar(estCarrera);
        ExecutorService poolAlt = Executors.newFixedThreadPool(2);
        CountDownLatch listoAlt = new CountDownLatch(1);
        Future<Integer> fLegado = poolAlt.submit(() -> {
            listoAlt.await();
            return estCarrera.sesion().post("/api/actividades/" + actividadId + "/intentos",
                    Map.of("respuestas", List.of(
                            Map.of("preguntaId", idVf, "opcionId", opVerdadero),
                            Map.of("preguntaId", idMult, "opcionIds", List.of(opCornea, opCristalino)))))
                    .statusCode();
        });
        Future<Integer> fModerno = poolAlt.submit(() -> {
            listoAlt.await();
            return estCarrera.sesion().post("/api/evaluaciones/" + actividadId + "/intentos/iniciar", Map.of())
                    .statusCode();
        });
        listoAlt.countDown();
        List<Integer> codigosAlt = List.of(fLegado.get(), fModerno.get());
        poolAlt.shutdownNow();
        assertThat(codigosAlt).containsExactlyInAnyOrder(201, 409);
        assertThat(sql.queryForObject("select count(*) from intento_actividad where actividad_id = ? and usuario_id = ?",
                Integer.class, actividadId, estCarrera.id())).isEqualTo(1);
    }

    @Test
    void autorizacionPorRolesPropiedadPreAuthorize403YRevocacionSesionEnVivo() throws Exception {
        var admin = sesionAdmin();
        Cuenta docenteA = crearDocente();
        Cuenta docenteB = crearDocente();
        Cuenta estudianteA = registrar();
        autenticar(estudianteA);
        Cuenta estudianteB = registrar();
        autenticar(estudianteB);

        // Regresión crítica: ADMIN (sin ESTUDIANTE) recibe 403 (nunca 500) en @PreAuthorize(COMO_ESTUDIANTE).
        JsonNode probAdminSol = admin.problema(admin.get("/api/me/solicitud-docente"), 403);
        assertThat(probAdminSol.path("code").asText()).isEqualTo("ACCESO_DENEGADO");
        admin.problema(admin.get("/api/docente/cursos"), 403);
        admin.problema(admin.get("/api/docente/actividades"), 403);
        admin.problema(admin.get("/api/docente/estudiantes"), 403);

        // Curso y actividad privada de docente A.
        UUID cursoAId = crearYPublicarCurso(docenteA, "Curso Privado Matriz EVA3");
        JsonNode actDocenteA = docenteA.sesion().json(docenteA.sesion().post("/api/docente/actividades", Map.of(
                "titulo", "Actividad Privada Docente A",
                "descripcion", "Pertenece exclusivamente al docente A.",
                "version", 0,
                "preguntas", List.of())), 201);
        UUID actDocenteAId = UUID.fromString(actDocenteA.required("id").asText());

        // ADMIN no puede gestionar ni restaurar actividades privadas de docentes.
        admin.problema(admin.get("/api/admin/actividades/" + actDocenteAId), 403);
        admin.problema(admin.post("/api/admin/papelera/ACTIVIDAD_GENERAL/" + actDocenteAId + "/restaurar", Map.of()), 403);

        // Estudiante A se inscribe en Curso A y crea un apunte personal privado.
        String codigoA = docenteA.sesion().json(docenteA.sesion().get("/api/docente/cursos/" + cursoAId + "/invitacion"), 200)
                .required("codigo").asText();
        estudianteA.sesion().json(estudianteA.sesion().post("/api/me/inscripciones", Map.of("codigo", codigoA)), 201);

        JsonNode apunteA = estudianteA.sesion().json(estudianteA.sesion().post("/api/me/apuntes", Map.of(
                "titulo", "Apunte estrictamente privado",
                "contenido", "<p>Notas personales del estudiante A.</p>")), 201);
        UUID apunteAId = UUID.fromString(apunteA.required("id").asText());

        // Aislamiento estricto de apuntes privados: estudiante B, docente A (dueño del curso) y admin reciben 403.
        estudianteB.sesion().problema(estudianteB.sesion().get("/api/me/apuntes/" + apunteAId), 403);
        estudianteB.sesion().problema(estudianteB.sesion().cambiar("DELETE", "/api/me/apuntes/" + apunteAId, Map.of()), 403);
        docenteA.sesion().problema(docenteA.sesion().get("/api/me/apuntes/" + apunteAId), 403);
        admin.problema(admin.get("/api/me/apuntes/" + apunteAId), 403);

        // Aislamiento de cursos: estudiante B sin inscripción y docente B reciben 403.
        estudianteB.sesion().problema(estudianteB.sesion().get("/api/me/cursos/" + cursoAId), 403);
        docenteB.sesion().problema(docenteB.sesion().get("/api/docente/cursos/" + cursoAId), 403);
        docenteB.sesion().problema(docenteB.sesion().cambiar("DELETE", "/api/docente/cursos/" + cursoAId + "?version=1", Map.of()), 403);

        // Revocación de rol DOCENTE en caliente: ActualizarSesionFilter actualiza autoridades en la siguiente petición.
        sql.update("delete from usuario_rol where usuario_id = ? and rol = 'DOCENTE'", docenteB.id());
        docenteB.sesion().problema(docenteB.sesion().get("/api/docente/cursos"), 403);

        // Cambio de epoca_sesion invalida la sesión activa inmediatamente (401).
        sql.update("update usuario set epoca_sesion = epoca_sesion + 1 where id = ?", estudianteB.id());
        estudianteB.sesion().problema(estudianteB.sesion().get("/api/auth/me"), 401);

        // Diferenciación explícita DOCENTE exclusivo vs ESTUDIANTE+DOCENTE promovido:
        Cuenta docenteSolo = registrar();
        sql.update("delete from usuario_rol where usuario_id = ? and rol = 'ESTUDIANTE'", docenteSolo.id());
        sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'DOCENTE')", docenteSolo.id());
        autenticar(docenteSolo);
        docenteSolo.sesion().json(docenteSolo.sesion().get("/api/docente/cursos"), 200);
        docenteSolo.sesion().problema(docenteSolo.sesion().get("/api/me/apuntes"), 403);
        docenteSolo.sesion().problema(docenteSolo.sesion().get("/api/me/inscripciones"), 403);
        docenteSolo.sesion().problema(docenteSolo.sesion().get("/api/me/solicitud-docente"), 403);

        // Docente promovido (ESTUDIANTE + DOCENTE) conserva acceso a sus propios apuntes y rutas docentes, nunca a apuntes ajenos.
        docenteA.sesion().json(docenteA.sesion().get("/api/me/apuntes"), 200);
        docenteA.sesion().json(docenteA.sesion().get("/api/docente/cursos"), 200);
        docenteA.sesion().problema(docenteA.sesion().get("/api/me/apuntes/" + apunteAId), 403);
    }

    @Test
    void rollbackRealEnRegistroAprobacionDocenteEliminacionCursoEntregaYCompensacionDeArchivoEnDisco() throws Exception {
        // 1. Rollback en registro de usuario + perfil_estudiante.
        String emailRollback = correoNuevo();
        assertThatThrownBy(() -> txTemplate.executeWithoutResult(status -> {
            identidadService.registrar("Usuario Rollback", emailRollback, UUID.randomUUID().toString());
            throw new IllegalStateException("Fallo controlado tras registro");
        })).isInstanceOf(IllegalStateException.class);
        assertThat(sql.queryForObject("select count(*) from usuario where email_normalizado = ?",
                Integer.class, emailRollback)).isZero();

        // 2. Rollback en aprobación docente (solicitud + rol DOCENTE + perfil_docente + auditoria_admin).
        Cuenta postulante = registrar();
        autenticar(postulante);
        UUID solicitudId = UUID.randomUUID();
        sql.update("""
                insert into solicitud_docente(id, solicitante_id, institucion, motivo, correo_institucional, estado, creado_en, version)
                values (?, ?, 'Liceo Prueba', 'Motivo de prueba para rollback', ?, 'PENDIENTE', now(), 0)
                """, solicitudId, postulante.id(), correoNuevo());

        assertThatThrownBy(() -> ejecutarComo(adminId, Set.of("ADMIN"), () -> txTemplate.executeWithoutResult(status -> {
            solicitudService.decidir(adminId, solicitudId, EstadoSolicitud.APROBADA, "Aprobación que debe revertirse");
            throw new IllegalStateException("Fallo controlado tras aprobar solicitud");
        }))).isInstanceOf(IllegalStateException.class);

        assertThat(sql.queryForObject("select estado from solicitud_docente where id = ?",
                String.class, solicitudId)).isEqualTo("PENDIENTE");
        assertThat(sql.queryForObject("select count(*) from usuario_rol where usuario_id = ? and rol = 'DOCENTE'",
                Integer.class, postulante.id())).isZero();
        assertThat(sql.queryForObject("select count(*) from perfil_docente where usuario_id = ?",
                Integer.class, postulante.id())).isZero();
        assertThat(sql.queryForObject("select count(*) from auditoria_admin where recurso_id = ?",
                Integer.class, solicitudId)).isZero();

        // 3. Rollback en eliminación lógica de curso (curso + revocación invitación + auditoría papelera).
        Cuenta docente = crearDocente();
        UUID cursoId = crearYPublicarCurso(docente, "Curso Rollback Eliminación");
        assertThatThrownBy(() -> txTemplate.executeWithoutResult(status -> {
            cursoService.eliminar(docente.id(), cursoId, 1L);
            throw new IllegalStateException("Fallo controlado tras eliminar curso");
        })).isInstanceOf(IllegalStateException.class);

        assertThat(sql.queryForObject("select estado from curso where id = ?", String.class, cursoId))
                .isEqualTo("PUBLICADO");
        assertThat(sql.queryForObject("select count(*) from invitacion_curso where curso_id = ? and estado = 'ACTIVA'",
                Integer.class, cursoId)).isEqualTo(1);
        assertThat(sql.queryForObject("select count(*) from auditoria_papelera_curso where curso_id = ?",
                Integer.class, cursoId)).isZero();

        // 4. Rollback en entrega de actividad (intento_actividad + respuesta_intento).
        JsonNode act = docente.sesion().json(docente.sesion().post("/api/docente/actividades", Map.of(
                "titulo", "Actividad Rollback Entrega",
                "descripcion", "Verifica atomicidad de entrega.",
                "version", 0,
                "preguntas", List.of(Map.of(
                        "tipo", "VERDADERO_FALSO",
                        "enunciado", "El iris regula la entrada de luz.",
                        "explicacion", "El iris controla el diámetro pupilar.",
                        "puntos", new BigDecimal("5.00"),
                        "seleccionMultiple", false,
                        "opciones", List.of(
                                Map.of("texto", "Verdadero", "correcta", true),
                                Map.of("texto", "Falso", "correcta", false)))))), 201);
        UUID actId = UUID.fromString(act.required("id").asText());
        docente.sesion().json(docente.sesion().cambiar("PATCH", "/api/docente/actividades/" + actId + "/publicacion",
                Map.of("version", act.required("version").asLong(), "publicada", true)), 200);
        UUID pregId = UUID.fromString(act.path("preguntas").get(0).required("id").asText());
        UUID opId = UUID.fromString(act.path("preguntas").get(0).path("opciones").get(0).required("id").asText());

        Cuenta estudiante = registrar();
        assertThatThrownBy(() -> txTemplate.executeWithoutResult(status -> {
            actividadService.responder(estudiante.id(), actId,
                    new IntentoActividadIn(List.of(new IntentoActividadIn.RespuestaIn(pregId, opId))));
            throw new IllegalStateException("Fallo controlado tras calificar intento");
        })).isInstanceOf(IllegalStateException.class);
        assertThat(sql.queryForObject("select count(*) from intento_actividad where actividad_id = ?",
                Integer.class, actId)).isZero();

        // 5. Rollback con compensación en sistema de archivos: el .bin creado se borra al revertirse la transacción SQL.
        Path carpetaCurso = materialesProperties.raizNormalizada().resolve(cursoId.toString());
        long archivosAntes = contarArchivos(carpetaCurso);
        byte[] pdfValido = "%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF\n".getBytes(StandardCharsets.ISO_8859_1);
        MockMultipartFile archivo = new MockMultipartFile(
                "archivo", "guia-rollback.pdf", "application/pdf", pdfValido);

        assertThatThrownBy(() -> txTemplate.executeWithoutResult(status -> {
            recursoCursoService.crearArchivo(docente.id(), cursoId,
                    new ArchivoCursoMetaIn("Guía que revierte", "Compensación en disco", null, null, 0L), archivo);
            throw new IllegalStateException("Fallo controlado tras guardar archivo y fila SQL");
        })).isInstanceOf(IllegalStateException.class);

        assertThat(sql.queryForObject("select count(*) from recurso_educativo where curso_id = ? and titulo = ?",
                Integer.class, cursoId, "Guía que revierte")).isZero();
        assertThat(contarArchivos(carpetaCurso)).isEqualTo(archivosAntes);
    }

    @Test
    void concurrenciaOptimista409EntregasEInscripcionesDuplicadasYLimitadorHttp429() throws Exception {
        Cuenta docente = crearDocente();
        Cuenta estudiante = registrar();
        autenticar(estudiante);
        Cuenta otroEstudiante = registrar();
        autenticar(otroEstudiante);

        // 1. Conflicto optimista @Version en ApuntePersonal -> 409 sin pérdida silenciosa.
        JsonNode apunte = estudiante.sesion().json(estudiante.sesion().post("/api/me/apuntes", Map.of(
                "titulo", "Apunte concurrencia",
                "contenido", "<p>Versión inicial del apunte.</p>")), 201);
        UUID apunteId = UUID.fromString(apunte.required("id").asText());
        long versionInicial = apunte.required("version").asLong();
        estudiante.sesion().json(estudiante.sesion().cambiar("PUT", "/api/me/apuntes/" + apunteId, Map.of(
                "titulo", "Apunte actualizado 1",
                "contenido", "<p>Primera edición ganadora.</p>",
                "version", versionInicial)), 200);
        estudiante.sesion().problema(estudiante.sesion().cambiar("PUT", "/api/me/apuntes/" + apunteId, Map.of(
                "titulo", "Edición obsoleta",
                "contenido", "<p>No debe sobrescribir.</p>",
                "version", versionInicial)), 409);

        // 2. Entrega concurrente simultánea sobre POST /api/actividades/{id}/intentos -> exactamente 1x 201 y 1x 409.
        JsonNode act = docente.sesion().json(docente.sesion().post("/api/docente/actividades", Map.of(
                "titulo", "Actividad concurrencia entrega",
                "descripcion", "Una sola entrega bajo carrera HTTP.",
                "version", 0,
                "preguntas", List.of(Map.of(
                        "tipo", "VERDADERO_FALSO",
                        "enunciado", "La retina contiene fotorreceptores.",
                        "explicacion", "Conos y bastones están en la retina.",
                        "puntos", new BigDecimal("3.00"),
                        "seleccionMultiple", false,
                        "opciones", List.of(
                                Map.of("texto", "Verdadero", "correcta", true),
                                Map.of("texto", "Falso", "correcta", false)))))), 201);
        UUID actId = UUID.fromString(act.required("id").asText());
        docente.sesion().json(docente.sesion().cambiar("PATCH", "/api/docente/actividades/" + actId + "/publicacion",
                Map.of("version", act.required("version").asLong(), "publicada", true)), 200);
        UUID pregId = UUID.fromString(act.path("preguntas").get(0).required("id").asText());
        UUID opId = UUID.fromString(act.path("preguntas").get(0).path("opciones").get(0).required("id").asText());

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch listo = new CountDownLatch(1);
        List<Future<Integer>> resultadosEntrega = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            resultadosEntrega.add(pool.submit(() -> {
                listo.await();
                try {
                    actividadService.responder(estudiante.id(), actId,
                            new IntentoActividadIn(List.of(new IntentoActividadIn.RespuestaIn(pregId, opId))));
                    return 201;
                } catch (org.springframework.web.server.ResponseStatusException ex) {
                    return ex.getStatusCode().value();
                }
            }));
        }
        listo.countDown();
        List<Integer> codigos = List.of(resultadosEntrega.get(0).get(), resultadosEntrega.get(1).get());
        pool.shutdownNow();

        assertThat(codigos).containsExactlyInAnyOrder(201, 409);
        assertThat(sql.queryForObject("select count(*) from intento_actividad where actividad_id = ? and usuario_id = ?",
                Integer.class, actId, estudiante.id())).isEqualTo(1);

        // 2b. Inscripción concurrente simultánea con el mismo código -> jamás duplica filas en inscripcion_curso.
        UUID cursoConcId = crearYPublicarCurso(docente, "Curso Concurrencia Inscripción");
        String codigoConc = docente.sesion().json(docente.sesion().get("/api/docente/cursos/" + cursoConcId + "/invitacion"), 200)
                .required("codigo").asText();
        ExecutorService poolInsc = Executors.newFixedThreadPool(2);
        CountDownLatch listoInsc = new CountDownLatch(1);
        List<Future<Integer>> resultadosInsc = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            resultadosInsc.add(poolInsc.submit(() -> {
                listoInsc.await();
                return otroEstudiante.sesion().post("/api/me/inscripciones", Map.of("codigo", codigoConc)).statusCode();
            }));
        }
        listoInsc.countDown();
        List<Integer> codigosInsc = List.of(resultadosInsc.get(0).get(), resultadosInsc.get(1).get());
        poolInsc.shutdownNow();
        assertThat(codigosInsc).allMatch(c -> c == 201 || c == 200 || c == 409);
        assertThat(codigosInsc).contains(201);
        assertThat(sql.queryForObject("select count(*) from inscripcion_curso where curso_id = ? and estudiante_usuario_id = ?",
                Integer.class, cursoConcId, otroEstudiante.id())).isEqualTo(1);

        // 3. Rate limit HTTP 429 en invitaciones inválidas + aislamiento de otro estudiante.
        for (int i = 0; i < 10; i++) {
            estudiante.sesion().problema(estudiante.sesion().get("/api/invitaciones/INVALIDO-" + i), 404);
        }
        JsonNode limite429 = estudiante.sesion().problema(estudiante.sesion().get("/api/invitaciones/INVALIDO-11"), 429);
        assertThat(limite429.path("code").asText()).isEqualTo("DEMASIADOS_INTENTOS");
        otroEstudiante.sesion().problema(otroEstudiante.sesion().get("/api/invitaciones/OTRO-INVALIDO"), 404);
    }

    @Test
    void auditoriaJpaValidacionesEnEspanolYRechazo415EnMateriales() throws Exception {
        Cuenta docente = crearDocente();
        UUID cursoId = crearYPublicarCurso(docente, "Curso Auditoría y Validación EVA3");

        // Auditoría JPA (@CreatedDate, @LastModifiedDate, @LastModifiedBy) verificada en PostgreSQL.
        assertThat(sql.queryForObject("select actualizado_por from curso where id = ?", UUID.class, cursoId))
                .isEqualTo(docente.id());
        java.sql.Timestamp creadoCursoInicial = sql.queryForObject("select creado_en from curso where id = ?",
                java.sql.Timestamp.class, cursoId);
        assertThat(creadoCursoInicial).isNotNull();

        // Actualización posterior conserva creado_en y docente_usuario_id sin alterar registros históricos ajenos.
        UUID cursoHistoricoId = crearYPublicarCurso(docente, "Curso Histórico Intacto EVA3");
        java.sql.Timestamp actHistoricoAntes = sql.queryForObject("select actualizado_en from curso where id = ?",
                java.sql.Timestamp.class, cursoHistoricoId);
        docente.sesion().json(docente.sesion().cambiar("PUT", "/api/docente/cursos/" + cursoId, Map.of(
                "nombre", "Curso Auditoría Editado EVA3",
                "descripcion", "Descripción actualizada para verificar conservación de creación.",
                "duracionSemanas", 6,
                "seleccionesAnatomicas", List.of(),
                "version", 1)), 200);
        assertThat(sql.queryForObject("select creado_en from curso where id = ?", java.sql.Timestamp.class, cursoId))
                .isEqualTo(creadoCursoInicial);
        assertThat(sql.queryForObject("select actualizado_en from curso where id = ?", java.sql.Timestamp.class, cursoHistoricoId))
                .isEqualTo(actHistoricoAntes);

        // Modificación administrativa con un segundo ADMIN conserva propietario original (docente_usuario_id) y registra al actor real en actualizado_por y auditoria_admin.
        var admin1 = sesionAdmin();
        JsonNode actAdmin = admin1.json(admin1.post("/api/admin/actividades", Map.of(
                "titulo", "Actividad General Auditoría Multi-Admin",
                "descripcion", "Creada por admin1 y editada por admin2.",
                "version", 0,
                "preguntas", List.of(Map.of(
                        "tipo", "VERDADERO_FALSO",
                        "enunciado", "El cristalino es biconvexo.",
                        "explicacion", "El cristalino enfoca la luz.",
                        "puntos", new BigDecimal("2.00"),
                        "seleccionMultiple", false,
                        "opciones", List.of(
                                Map.of("texto", "Verdadero", "correcta", true),
                                Map.of("texto", "Falso", "correcta", false)))))), 201);
        UUID actAdminId = UUID.fromString(actAdmin.required("id").asText());
        java.sql.Timestamp creadoActAdmin = sql.queryForObject("select creado_en from recurso_educativo where id = ?",
                java.sql.Timestamp.class, actAdminId);

        Cuenta admin2 = registrar();
        sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'ADMIN')", admin2.id());
        autenticar(admin2);
        admin2.sesion().json(admin2.sesion().cambiar("PATCH", "/api/admin/actividades/" + actAdminId + "/estado",
                Map.of("version", actAdmin.required("version").asLong(), "accion", "PUBLICAR")), 200);

        assertThat(sql.queryForObject("select docente_usuario_id from recurso_educativo where id = ?",
                UUID.class, actAdminId)).isEqualTo(adminId);
        assertThat(sql.queryForObject("select creado_en from recurso_educativo where id = ?",
                java.sql.Timestamp.class, actAdminId)).isEqualTo(creadoActAdmin);
        assertThat(sql.queryForObject("select actualizado_por from recurso_educativo where id = ?",
                UUID.class, actAdminId)).isEqualTo(admin2.id());
        assertThat(sql.queryForObject(
                "select actor_usuario_id from auditoria_admin where recurso_id = ? and accion = 'ACTIVIDAD_PUBLICADA'",
                UUID.class, actAdminId)).isEqualTo(admin2.id());

        // ConstraintViolationException (@Max(50) en size) devuelve 400 ProblemDetail con fieldErrors en español.
        JsonNode violacion = docente.sesion().problema(docente.sesion().get("/api/docente/actividades?size=999"), 400);
        assertThat(violacion.path("code").asText()).isEqualTo("ENTRADA_INVALIDA");
        assertThat(violacion.path("traceId").asText()).isNotBlank();
        assertThat(violacion.path("fieldErrors").isArray()).isTrue();
        assertThat(violacion.path("fieldErrors").size()).isGreaterThanOrEqualTo(1);
        assertThat(violacion.path("fieldErrors").get(0).path("field").asText()).isEqualTo("size");
        assertThat(violacion.path("fieldErrors").get(0).path("message").asText())
                .contains("50")
                .doesNotContain("must be");

        // Rechazo 415 al subir archivo .pdf con firma falsa (texto plano).
        String boundary = "----AnatomixAuditBoundary72";
        ByteArrayOutputStream cuerpo = new ByteArrayOutputStream();
        String meta = mapper.writeValueAsString(Map.of(
                "titulo", "PDF falsificado",
                "descripcion", "Prueba de cabecera mágica",
                "version", 0));
        cuerpo.write(("--" + boundary + "\r\n"
                + "Content-Disposition: form-data; name=\"datos\"\r\n"
                + "Content-Type: application/json\r\n\r\n"
                + meta + "\r\n"
                + "--" + boundary + "\r\n"
                + "Content-Disposition: form-data; name=\"archivo\"; filename=\"falso.pdf\"\r\n"
                + "Content-Type: application/pdf\r\n\r\n"
                + "Esto NO es un archivo PDF real\r\n"
                + "--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        var reqFalso = docente.sesion().conCsrf(docente.sesion().peticion("/api/docente/cursos/" + cursoId + "/recursos/archivos"))
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(java.net.http.HttpRequest.BodyPublishers.ofByteArray(cuerpo.toByteArray()));
        JsonNode resp415 = docente.sesion().problema(docente.sesion().enviar(reqFalso), 415);
        assertThat(resp415.path("code").asText()).isEqualTo("FORMATO_NO_ADMITIDO");

        // Rechazo 413 al superar el límite real de 10 MiB en materiales educativos.
        ByteArrayOutputStream cuerpoGrande = new ByteArrayOutputStream();
        String metaGrande = mapper.writeValueAsString(Map.of(
                "titulo", "PDF sobredimensionado",
                "descripcion", "Supera el límite real de 10 MiB",
                "version", 0));
        byte[] encabezadoPdf = "%PDF-1.4\n".getBytes(StandardCharsets.ISO_8859_1);
        byte[] relleno = new byte[10 * 1024 * 1024 + 64 * 1024];
        byte[] colaPdf = "\n%%EOF\n".getBytes(StandardCharsets.ISO_8859_1);
        cuerpoGrande.write(("--" + boundary + "\r\n"
                + "Content-Disposition: form-data; name=\"datos\"\r\n"
                + "Content-Type: application/json\r\n\r\n"
                + metaGrande + "\r\n"
                + "--" + boundary + "\r\n"
                + "Content-Disposition: form-data; name=\"archivo\"; filename=\"grande.pdf\"\r\n"
                + "Content-Type: application/pdf\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        cuerpoGrande.write(encabezadoPdf);
        cuerpoGrande.write(relleno);
        cuerpoGrande.write(colaPdf);
        cuerpoGrande.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        var reqGrande = docente.sesion().conCsrf(docente.sesion().peticion("/api/docente/cursos/" + cursoId + "/recursos/archivos"))
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(java.net.http.HttpRequest.BodyPublishers.ofByteArray(cuerpoGrande.toByteArray()));
        JsonNode resp413 = docente.sesion().problema(docente.sesion().enviar(reqGrande), 413);
        assertThat(resp413.path("code").asText()).isEqualTo("ARCHIVO_DEMASIADO_GRANDE");
    }

    private long contarArchivos(Path carpeta) throws Exception {
        if (!Files.exists(carpeta)) {
            return 0L;
        }
        try (Stream<Path> flujo = Files.list(carpeta)) {
            return flujo.filter(Files::isRegularFile).count();
        }
    }

    private void ejecutarComo(UUID actorId, Set<String> roles, Runnable accion) {
        SecurityContext previo = SecurityContextHolder.getContext();
        try {
            SecurityContext ctx = SecurityContextHolder.createEmptyContext();
            var sesion = new cl.anatomix.dto.SesionOut(actorId, "Actor Prueba", roles);
            ctx.setAuthentication(UsuarioDeAcceso.autenticacion(sesion, 0L));
            SecurityContextHolder.setContext(ctx);
            accion.run();
        } finally {
            SecurityContextHolder.setContext(previo);
        }
    }
}
