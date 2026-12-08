package cl.anatomix;

import cl.anatomix.service.PurgaPapeleraService;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;

import static org.assertj.core.api.Assertions.assertThat;

@Import(ProteccionAcademicaCurso079Tests.ConfigReloj.class)
class ProteccionAcademicaCurso079Tests extends PruebasHttp {

    private static final UUID MODELO_ANATOMICO_BASE = UUID.fromString("00000000-0000-0000-0000-000000000101");

    @TestConfiguration
    static class ConfigReloj {
        @Bean
        @Primary
        RelojControlable relojControlable() {
            return new RelojControlable();
        }
    }

    static class RelojControlable extends Clock {
        private final AtomicReference<Instant> ahora = new AtomicReference<>(Instant.now().truncatedTo(ChronoUnit.SECONDS));

        void reiniciar() {
            ahora.set(Instant.now().truncatedTo(ChronoUnit.SECONDS));
        }

        void avanzar(Duration delta) {
            ahora.updateAndGet(actual -> actual.plus(delta));
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return ahora.get();
        }
    }

    @Autowired
    RelojControlable reloj;

    @Autowired
    PurgaPapeleraService purgaPapelera;

    @BeforeEach
    void reiniciarReloj() {
        reloj.reiniciar();
    }

    @Test
    void proteccionAcademicaCompletaDuracionEditableYPapeleraProtegida() throws Exception {
        Cuenta docente = registrarDocente();
        Cuenta docenteAjeno = registrarDocente();
        Cuenta estudianteA = registrar();
        autenticar(estudianteA);
        Cuenta estudianteB = registrar();
        autenticar(estudianteB);

        JsonNode curso = crearCursoCompleto(docente, "Curso Protección 079.7.1", 4);
        String cursoId = curso.required("id").asText();

        JsonNode videoInicial = docente.sesion().json(
                docente.sesion().post("/api/docente/cursos/" + cursoId + "/recursos/videos", Map.of(
                        "titulo", "Video inicial del curso",
                        "descripcion", "Material base",
                        "urlYoutube", "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                        "version", 0)),
                201);
        String videoInicialId = videoInicial.required("id").asText();
        long videoInicialVersion = videoInicial.required("version").asLong();

        // 1. Publicar sin inscripciones ni historial permite regresar a borrador
        JsonNode publicadoSinInscritos = cambiarEstado(docente, cursoId, curso.required("version").asLong(), "PUBLICADO");
        Instant primeraPublicacionOriginal = Instant.parse(publicadoSinInscritos.required("primeraPublicacionEn").asText());
        assertThat(publicadoSinInscritos.required("puedeVolverABorrador").asBoolean()).isTrue();
        assertThat(publicadoSinInscritos.required("protegidoAcademicamente").asBoolean()).isFalse();

        JsonNode vueltoBorrador = cambiarEstado(docente, cursoId, publicadoSinInscritos.required("version").asLong(), "BORRADOR");
        assertThat(vueltoBorrador.required("estado").asText()).isEqualTo("BORRADOR");

        // 2. Volver a publicar e inscribir dos estudiantes
        cambiarEstado(docente, cursoId, vueltoBorrador.required("version").asLong(), "PUBLICADO");
        String codigo = docente.sesion().json(docente.sesion().get("/api/docente/cursos/" + cursoId + "/invitacion"), 200)
                .required("codigo").asText();
        JsonNode inscA = estudianteA.sesion().json(
                estudianteA.sesion().post("/api/me/inscripciones", Map.of("codigo", codigo)), 201);
        JsonNode inscB = estudianteB.sesion().json(
                estudianteB.sesion().post("/api/me/inscripciones", Map.of("codigo", codigo)), 201);
        String inscripcionAId = inscA.required("inscripcionId").asText();
        String inscripcionBId = inscB.required("inscripcionId").asText();

        JsonNode detalleProtegido = docente.sesion().json(docente.sesion().get("/api/docente/cursos/" + cursoId), 200);
        assertThat(detalleProtegido.required("cantidadInscritos").asLong()).isEqualTo(2L);
        assertThat(detalleProtegido.required("puedeVolverABorrador").asBoolean()).isFalse();
        assertThat(detalleProtegido.required("protegidoAcademicamente").asBoolean()).isTrue();

        // 3. Rechaza volver a borrador y enviar a papelera con estudiantes inscritos
        JsonNode errBorradorInscrito = docente.sesion().json(
                docente.sesion().cambiar("PATCH", "/api/docente/cursos/" + cursoId + "/estado",
                        Map.of("version", detalleProtegido.required("version").asLong(), "estado", "BORRADOR")),
                409);
        assertThat(errBorradorInscrito.path("detail").asText()).contains("estudiantes inscritos");

        JsonNode errPapeleraInscrito = docente.sesion().json(
                docente.sesion().cambiar("DELETE", "/api/docente/cursos/" + cursoId
                        + "?version=" + detalleProtegido.required("version").asLong(), null),
                409);
        assertThat(errPapeleraInscrito.path("detail").asText())
                .isEqualTo("No puedes eliminar un curso con estudiantes inscritos.");

        // 4. Conceder ampliación individual a estudiante A (+70 días) antes de cambiar duración
        Instant ampliacionA = primeraPublicacionOriginal.plus(70, ChronoUnit.DAYS);
        JsonNode detalleInscA = docente.sesion().json(
                docente.sesion().get("/api/docente/estudiantes/" + inscripcionAId), 200);
        docente.sesion().json(
                docente.sesion().post("/api/docente/estudiantes/" + inscripcionAId + "/ampliacion", Map.of(
                        "nuevaFechaLimite", ampliacionA.toString(),
                        "comentario", "Ampliación individual estudiante A",
                        "version", detalleInscA.required("version").asLong())),
                200);

        // 5. Permitir editar nombre, descripción Y duración (4 -> 6 semanas) recalculando desde primeraPublicacionEn
        JsonNode cursoDuracionAmpliada = docente.sesion().json(
                docente.sesion().cambiar("PUT", "/api/docente/cursos/" + cursoId, Map.of(
                        "nombre", "Curso Protección 079.7.1 — Editado",
                        "descripcion", "Descripción actualizada con estudiantes activos",
                        "duracionSemanas", 6,
                        "seleccionesAnatomicas", List.of(Map.of(
                                "modeloId", MODELO_ANATOMICO_BASE.toString(),
                                "estructuraIds", List.of())),
                        "version", detalleProtegido.required("version").asLong())),
                200);
        assertThat(cursoDuracionAmpliada.required("duracionSemanas").asInt()).isEqualTo(6);
        assertThat(Instant.parse(cursoDuracionAmpliada.required("primeraPublicacionEn").asText()))
                .isEqualTo(primeraPublicacionOriginal);
        assertThat(Instant.parse(cursoDuracionAmpliada.required("fechaLimiteGeneral").asText()))
                .isEqualTo(primeraPublicacionOriginal.plus(42, ChronoUnit.DAYS));

        // Verificar que la ampliación individual de A (+70 días) se conserva intacta
        JsonNode detalleInscATrasCambio = docente.sesion().json(
                docente.sesion().get("/api/docente/estudiantes/" + inscripcionAId), 200);
        assertThat(Instant.parse(detalleInscATrasCambio.required("fechaLimiteIndividual").asText()))
                .isEqualTo(ampliacionA);

        // 6. Avanzar 10 días -> rechazar reducción a 1 semana (genera fecha pasada)
        reloj.avanzar(Duration.ofDays(10));
        docente.sesion().json(
                docente.sesion().cambiar("PUT", "/api/docente/cursos/" + cursoId, Map.of(
                        "nombre", "Curso Protección 079.7.1 — Editado",
                        "descripcion", "Descripción actualizada con estudiantes activos",
                        "duracionSemanas", 1,
                        "seleccionesAnatomicas", List.of(Map.of(
                                "modeloId", MODELO_ANATOMICO_BASE.toString(),
                                "estructuraIds", List.of())),
                        "version", cursoDuracionAmpliada.required("version").asLong())),
                400);

        // 7. Rechazar cambio de modelos anatómicos
        JsonNode errAnatomia = docente.sesion().json(
                docente.sesion().cambiar("PUT", "/api/docente/cursos/" + cursoId, Map.of(
                        "nombre", "Curso Protección 079.7.1 — Editado",
                        "descripcion", "Descripción actualizada con estudiantes activos",
                        "duracionSemanas", 6,
                        "seleccionesAnatomicas", List.of(),
                        "version", cursoDuracionAmpliada.required("version").asLong())),
                409);
        assertThat(errAnatomia.path("detail").asText()).contains("modelos anatómicos");

        // 8. Materiales: permite añadir nuevo video y editar título/descripción del existente; bloquea eliminar o sustituir URL
        docente.sesion().json(
                docente.sesion().post("/api/docente/cursos/" + cursoId + "/recursos/videos", Map.of(
                        "titulo", "Video adicional de refuerzo",
                        "descripcion", "Nuevo recurso permitido",
                        "urlYoutube", "https://www.youtube.com/watch?v=9bZkp7q19f0",
                        "version", 0)),
                201);

        JsonNode videoMetaEditado = docente.sesion().json(
                docente.sesion().cambiar("PUT", "/api/docente/cursos/" + cursoId + "/recursos/" + videoInicialId + "/video", Map.of(
                        "titulo", "Video inicial del curso (actualizado)",
                        "descripcion", "Descripción mejorada sin sustituir contenido",
                        "urlYoutube", "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                        "version", videoInicialVersion)),
                200);
        long videoVersion2 = videoMetaEditado.required("version").asLong();

        docente.sesion().json(
                docente.sesion().cambiar("DELETE", "/api/docente/cursos/" + cursoId + "/recursos/" + videoInicialId
                        + "?version=" + videoVersion2, null),
                409);

        docente.sesion().json(
                docente.sesion().cambiar("PUT", "/api/docente/cursos/" + cursoId + "/recursos/" + videoInicialId + "/video", Map.of(
                        "titulo", "Video inicial del curso (actualizado)",
                        "descripcion", "Intento de sustitución",
                        "urlYoutube", "https://www.youtube.com/watch?v=3JZ_D3ELwOQ",
                        "version", videoVersion2)),
                409);

        // 9. Evaluaciones: rechaza modificar prácticas y examen final con mensajes específicos
        JsonNode practicas = docente.sesion().json(
                docente.sesion().get("/api/docente/cursos/" + cursoId + "/practicas?page=0&size=10"), 200);
        String practicaId = practicas.required("items").get(0).required("id").asText();

        JsonNode errPractica = docente.sesion().json(
                docente.sesion().cambiar("DELETE", "/api/docente/cursos/" + cursoId + "/practicas/" + practicaId, null), 409);
        assertThat(errPractica.path("detail").asText())
                .isEqualTo("No puedes modificar las prácticas de un curso con estudiantes inscritos.");

        JsonNode examen = docente.sesion().json(docente.sesion().get("/api/docente/cursos/" + cursoId + "/examen"), 200);
        JsonNode errExamen = docente.sesion().json(
                docente.sesion().cambiar("PUT", "/api/docente/cursos/" + cursoId + "/examen", Map.of(
                        "titulo", "Examen modificado",
                        "instrucciones", "Intento ilegal",
                        "tiempoLimiteMinutos", 45,
                        "intentosPermitidos", 2,
                        "porcentajeAprobacion", 60,
                        "version", examen.required("version").asLong())),
                409);
        assertThat(errExamen.path("detail").asText())
                .isEqualTo("No puedes modificar el examen final de un curso con estudiantes inscritos.");

        // 10. Intento en curso bloquea reducción de duración
        JsonNode intentoEnCurso = estudianteA.sesion().json(
                estudianteA.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/iniciar", Map.of()), 201);
        JsonNode errReducirConIntento = docente.sesion().json(
                docente.sesion().cambiar("PUT", "/api/docente/cursos/" + cursoId, Map.of(
                        "nombre", "Curso Protección 079.7.1 — Editado",
                        "descripcion", "Descripción actualizada con estudiantes activos",
                        "duracionSemanas", 3,
                        "seleccionesAnatomicas", List.of(Map.of(
                                "modeloId", MODELO_ANATOMICO_BASE.toString(),
                                "estructuraIds", List.of())),
                        "version", cursoDuracionAmpliada.required("version").asLong())),
                409);
        assertThat(errReducirConIntento.path("detail").asText()).contains("intentos evaluativos en curso");

        // Entregar intento y cancelar ambas inscripciones -> historial sigue protegiendo borrador y papelera
        estudianteA.sesion().json(
                estudianteA.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/"
                                + intentoEnCurso.required("intentoId").asText() + "/entregar",
                        Map.of("version", intentoEnCurso.required("version").asLong(),
                                "respuestas", construirRespuestasTodas(intentoEnCurso.required("preguntas")))),
                200);

        JsonNode inscACancelar = docente.sesion().json(docente.sesion().get("/api/docente/estudiantes/" + inscripcionAId), 200);
        docente.sesion().json(docente.sesion().cambiar("PATCH", "/api/docente/estudiantes/" + inscripcionAId + "/estado",
                Map.of("estado", "CANCELADA", "version", inscACancelar.required("version").asLong())), 200);
        JsonNode inscBCancelar = docente.sesion().json(docente.sesion().get("/api/docente/estudiantes/" + inscripcionBId), 200);
        docente.sesion().json(docente.sesion().cambiar("PATCH", "/api/docente/estudiantes/" + inscripcionBId + "/estado",
                Map.of("estado", "CANCELADA", "version", inscBCancelar.required("version").asLong())), 200);

        JsonNode cursoConHistorial = docente.sesion().json(docente.sesion().get("/api/docente/cursos/" + cursoId), 200);
        assertThat(cursoConHistorial.required("cantidadInscritos").asLong()).isEqualTo(0L);
        assertThat(cursoConHistorial.required("tieneHistorialAcademico").asBoolean()).isTrue();

        JsonNode errPapeleraHistorial = docente.sesion().json(
                docente.sesion().cambiar("DELETE", "/api/docente/cursos/" + cursoId
                        + "?version=" + cursoConHistorial.required("version").asLong(), null),
                409);
        assertThat(errPapeleraHistorial.path("detail").asText()).contains("historial académico");

        // 11. Protección en purga automática D18 (si un curso histórico con historial ya estuviera en ELIMINADO)
        sql.update("UPDATE curso SET estado = 'ELIMINADO', eliminado_en = now() - interval '10 days', eliminado_por = docente_usuario_id WHERE id = ?",
                UUID.fromString(cursoId));
        var resultadoPurga = purgaPapelera.purgarCursoSiVencido(UUID.fromString(cursoId), Instant.now());
        assertThat(resultadoPurga.purgado()).isFalse();

        // 12. Curso sin estudiantes ni historial sí puede enviarse a la papelera (204)
        JsonNode cursoEliminable = crearCursoCompleto(docente, "Curso Sin Inscritos Eliminable", 2);
        String cursoElimId = cursoEliminable.required("id").asText();
        JsonNode cursoElimPub = cambiarEstado(docente, cursoElimId, cursoEliminable.required("version").asLong(), "PUBLICADO");
        assertThat(docente.sesion().cambiar("DELETE", "/api/docente/cursos/" + cursoElimId
                + "?version=" + cursoElimPub.required("version").asLong(), null).statusCode()).isEqualTo(204);

        // 13. Curso finalizado rechaza volver a borrador, enviar a papelera y cambiar duración
        JsonNode cursoFinalizable = crearCursoCompleto(docente, "Curso Finalizado 079.7.1", 1);
        String cursoFinId = cursoFinalizable.required("id").asText();
        JsonNode cursoFinPub = cambiarEstado(docente, cursoFinId, cursoFinalizable.required("version").asLong(), "PUBLICADO");
        reloj.avanzar(Duration.ofDays(8));

        docente.sesion().json(
                docente.sesion().cambiar("DELETE", "/api/docente/cursos/" + cursoFinId
                        + "?version=" + cursoFinPub.required("version").asLong(), null),
                409);
        docente.sesion().json(
                docente.sesion().cambiar("PUT", "/api/docente/cursos/" + cursoFinId, Map.of(
                        "nombre", "Curso Finalizado 079.7.1",
                        "descripcion", "Intento de reapertura",
                        "duracionSemanas", 8,
                        "seleccionesAnatomicas", List.of(Map.of(
                                "modeloId", MODELO_ANATOMICO_BASE.toString(),
                                "estructuraIds", List.of())),
                        "version", cursoFinPub.required("version").asLong())),
                409);

        // 14. Docente ajeno recibe 403
        docenteAjeno.sesion().json(
                docenteAjeno.sesion().cambiar("DELETE", "/api/docente/cursos/" + cursoFinId
                        + "?version=" + cursoFinPub.required("version").asLong(), null),
                403);
    }

    private Cuenta registrarDocente() throws Exception {
        Cuenta c = registrar();
        sql.update("INSERT INTO usuario_rol (usuario_id, rol) VALUES (?, 'DOCENTE') ON CONFLICT DO NOTHING", c.id());
        autenticar(c);
        return c;
    }

    private JsonNode crearCursoCompleto(Cuenta docente, String nombre, int semanas) throws Exception {
        JsonNode creado = docente.sesion().json(docente.sesion().post("/api/docente/cursos", Map.of(
                "nombre", nombre,
                "descripcion", "Curso sintético de prueba 079.7.1.",
                "duracionSemanas", semanas,
                "seleccionesAnatomicas", List.of(Map.of(
                        "modeloId", MODELO_ANATOMICO_BASE.toString(),
                        "estructuraIds", List.of())),
                "version", 0)), 201);
        String ruta = "/api/docente/cursos/" + creado.required("id").asText();

        List<Map<String, Object>> preguntasPractica = new ArrayList<>();
        for (int i = 1; i <= 5; i++) {
            preguntasPractica.add(preguntaVf("Pregunta práctica " + i));
        }
        docente.sesion().json(docente.sesion().post(ruta + "/practicas", Map.of(
                "titulo", "Práctica " + nombre,
                "descripcion", "Práctica sintética completa.",
                "tipoPractica", "VERDADERO_FALSO",
                "modeloId", MODELO_ANATOMICO_BASE.toString(),
                "estructuraIds", List.of(),
                "preguntasObjetivo", 5,
                "preguntas", preguntasPractica,
                "version", 0)), 201);

        JsonNode examenUltimo = null;
        for (int i = 1; i <= 20; i++) {
            examenUltimo = docente.sesion().json(
                    docente.sesion().post(ruta + "/examen/preguntas", preguntaVf("Pregunta examen " + i)), 201);
        }
        docente.sesion().json(docente.sesion().post(ruta + "/examen/finalizar", Map.of(
                "titulo", "Examen final " + nombre,
                "instrucciones", "Responde todas las preguntas.",
                "tiempoLimiteMinutos", 30,
                "intentosPermitidos", 1,
                "porcentajeAprobacion", 70,
                "version", examenUltimo.required("version").asLong())), 200);

        return docente.sesion().json(docente.sesion().get(ruta), 200);
    }

    private JsonNode cambiarEstado(Cuenta docente, String cursoId, long version, String estado) throws Exception {
        return docente.sesion().json(
                docente.sesion().cambiar("PATCH", "/api/docente/cursos/" + cursoId + "/estado",
                        Map.of("version", version, "estado", estado)),
                200);
    }

    private List<Map<String, Object>> construirRespuestasTodas(JsonNode preguntas) {
        List<Map<String, Object>> lista = new ArrayList<>();
        for (JsonNode p : preguntas) {
            String pid = p.has("preguntaId") ? p.required("preguntaId").asText() : p.required("id").asText();
            JsonNode primeraOp = p.required("opciones").get(0);
            String opId = primeraOp.has("opcionId") ? primeraOp.required("opcionId").asText() : primeraOp.required("id").asText();
            lista.add(Map.of("preguntaId", pid, "opcionIds", List.of(opId)));
        }
        return lista;
    }

    private Map<String, Object> preguntaVf(String enunciado) {
        return Map.of(
                "tipo", "VERDADERO_FALSO",
                "enunciado", enunciado,
                "puntos", 1,
                "seleccionMultiple", false,
                "explicacion", "Explicación sintética",
                "opciones", List.of(
                        Map.of("texto", "Verdadero", "correcta", true),
                        Map.of("texto", "Falso", "correcta", false)));
    }
}
