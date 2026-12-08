package cl.anatomix;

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

@Import(CicloVidaCursoAmpliacionesTests.ConfigReloj.class)
class CicloVidaCursoAmpliacionesTests extends PruebasHttp {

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

    @BeforeEach
    void reiniciarReloj() {
        reloj.reiniciar();
    }

    @Test
    void cicloVidaCompletoDosEstudiantesAmpliacionesEIntentoEnEjecucion() throws Exception {
        Cuenta docente = registrarDocente();
        Cuenta docenteAjeno = registrarDocente();
        Cuenta estudianteA = registrar();
        autenticar(estudianteA);
        Cuenta estudianteB = registrar();
        autenticar(estudianteB);
        Cuenta estudianteTardio = registrar();
        autenticar(estudianteTardio);

        // 1. Crear curso con duración de 2 semanas, práctica completa y examen final de 20 preguntas
        JsonNode cursoCreado = crearCursoCompleto(docente, "Curso Ciclo de Vida 2 Semanas", 2);
        String cursoId = cursoCreado.required("id").asText();
        assertThat(cursoCreado.required("estado").asText()).isEqualTo("BORRADOR");
        assertThat(cursoCreado.get("primeraPublicacionEn").isNull()).isTrue();
        assertThat(cursoCreado.get("fechaLimiteGeneral").isNull()).isTrue();

        // 2. Publicar por primera vez -> registra primeraPublicacionEn y fechaLimiteGeneral (+14 días)
        Instant instantePublicacion = reloj.instant();
        JsonNode publicado = cambiarEstadoCurso(docente, cursoId, cursoCreado.required("version").asLong(), "PUBLICADO");
        assertThat(publicado.required("estado").asText()).isEqualTo("PUBLICADO");
        assertThat(publicado.required("finalizado").asBoolean()).isFalse();
        Instant primeraPub = Instant.parse(publicado.required("primeraPublicacionEn").asText());
        Instant finGeneral = Instant.parse(publicado.required("fechaLimiteGeneral").asText());
        assertThat(primeraPub).isEqualTo(instantePublicacion);
        assertThat(finGeneral).isEqualTo(instantePublicacion.plus(14, ChronoUnit.DAYS));

        // 3. Volver a BORRADOR, enviar a PAPELERA, restaurar y republicar tras avanzar 3 días -> NO reinicia el plazo
        reloj.avanzar(Duration.ofDays(3));
        JsonNode borrador = cambiarEstadoCurso(docente, cursoId, publicado.required("version").asLong(), "BORRADOR");
        assertThat(borrador.required("estado").asText()).isEqualTo("BORRADOR");
        assertThat(Instant.parse(borrador.required("primeraPublicacionEn").asText())).isEqualTo(primeraPub);
        assertThat(Instant.parse(borrador.required("fechaLimiteGeneral").asText())).isEqualTo(finGeneral);

        docente.sesion().cambiar("DELETE", "/api/docente/cursos/" + cursoId + "?version=" + borrador.required("version").asLong(), Map.of());
        JsonNode papelera = docente.sesion().json(docente.sesion().get("/api/docente/cursos/papelera"), 200);
        long versionEnPapelera = buscarCursoEnLista(papelera.required("items"), cursoId).required("version").asLong();
        JsonNode restaurado = docente.sesion().json(docente.sesion().post("/api/docente/cursos/" + cursoId + "/restaurar",
                Map.of("version", versionEnPapelera)), 200);
        assertThat(restaurado.required("estado").asText()).isEqualTo("BORRADOR");
        assertThat(Instant.parse(restaurado.required("primeraPublicacionEn").asText())).isEqualTo(primeraPub);

        JsonNode republicado = cambiarEstadoCurso(docente, cursoId, restaurado.required("version").asLong(), "PUBLICADO");
        assertThat(Instant.parse(republicado.required("primeraPublicacionEn").asText())).isEqualTo(primeraPub);
        assertThat(Instant.parse(republicado.required("fechaLimiteGeneral").asText())).isEqualTo(finGeneral);

        // 4. Inscribir a Estudiante A y Estudiante B mientras el curso está vigente
        String codigo = docente.sesion().json(docente.sesion().get("/api/docente/cursos/" + cursoId + "/invitacion"), 200)
                .required("codigo").asText();
        JsonNode inscA = estudianteA.sesion().json(estudianteA.sesion().post("/api/me/inscripciones",
                Map.of("codigo", codigo)), 201);
        JsonNode inscB = estudianteB.sesion().json(estudianteB.sesion().post("/api/me/inscripciones",
                Map.of("codigo", codigo)), 201);
        String inscripcionAId = inscA.required("inscripcionId").asText();
        String inscripcionBId = inscB.required("inscripcionId").asText();

        // 5. Ambos completan una práctica dentro del plazo y obtienen resultados persistentes
        String intentoPracticaA = completarPracticaUnificada(estudianteA, cursoId);
        String intentoPracticaB = completarPracticaUnificada(estudianteB, cursoId);

        // 6. Estudiante B inicia un intento de práctica antes del vencimiento (intento en ejecución)
        JsonNode practicaEnCursoB = estudianteB.sesion().json(
                estudianteB.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/iniciar", Map.of()), 201);
        String intentoEnCursoBId = practicaEnCursoB.required("intentoId").asText();
        long versionEnCursoB = practicaEnCursoB.required("version").asLong();

        // 7. Avanzar el reloj más allá del plazo general (+12 días -> día 15 > 14) -> Curso FINALIZADO
        reloj.avanzar(Duration.ofDays(12));

        // 7a. Docente ve el curso como FINALIZADO (NO en papelera ni eliminado) y funciona el filtro FINALIZADO
        JsonNode detalleDocente = docente.sesion().json(docente.sesion().get("/api/docente/cursos/" + cursoId), 200);
        assertThat(detalleDocente.required("estado").asText()).isEqualTo("FINALIZADO");
        assertThat(detalleDocente.required("finalizado").asBoolean()).isTrue();
        JsonNode listaFinalizados = docente.sesion().json(docente.sesion().get("/api/docente/cursos?estado=FINALIZADO"), 200);
        assertThat(buscarCursoEnLista(listaFinalizados.required("items"), cursoId)).isNotNull();
        JsonNode listaPublicados = docente.sesion().json(docente.sesion().get("/api/docente/cursos?estado=PUBLICADO"), 200);
        assertThat(buscarCursoEnLista(listaPublicados.required("items"), cursoId)).isNull();
        assertThat(docente.sesion().json(docente.sesion().get("/api/docente/cursos/papelera"), 200)
                .required("totalElements").asInt()).isZero();

        // 7b. Bloqueo de nuevas inscripciones e invitaciones tras vencimiento
        var invPrevTardio = estudianteTardio.sesion().get("/api/invitaciones/" + codigo);
        assertThat(invPrevTardio.statusCode()).isEqualTo(409);
        var inscTardio = estudianteTardio.sesion().post("/api/me/inscripciones", Map.of("codigo", codigo));
        assertThat(inscTardio.statusCode()).isEqualTo(409);
        var regenerarInv = docente.sesion().post("/api/docente/cursos/" + cursoId + "/invitacion/regenerar", Map.of());
        assertThat(regenerarInv.statusCode()).isEqualTo(409);

        // 7c. Estudiante B puede terminar su intento de práctica iniciado válidamente ANTES del vencimiento
        JsonNode entregaEnCursoB = estudianteB.sesion().json(
                estudianteB.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoEnCursoBId + "/entregar",
                        Map.of("version", versionEnCursoB, "respuestas", construirRespuestasTodas(practicaEnCursoB.required("preguntas")))),
                200);
        assertThat(entregaEnCursoB.required("intentoId").asText()).isEqualTo(intentoEnCursoBId);

        // 7d. Conservación de acceso de lectura y resultados anteriores; bloqueo de nuevos intentos para A y B
        JsonNode vistaCursoA = estudianteA.sesion().json(estudianteA.sesion().get("/api/me/cursos/" + cursoId), 200);
        assertThat(vistaCursoA.required("plazoEducativo").required("estadoEducativo").asText()).isEqualTo("FINALIZADO");
        assertThat(vistaCursoA.required("plazoEducativo").required("puedeIniciarEvaluaciones").asBoolean()).isFalse();
        assertThat(estudianteA.sesion().get("/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoPracticaA + "/resultado")
                .statusCode()).isEqualTo(200);
        assertThat(estudianteB.sesion().get("/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoPracticaB + "/resultado")
                .statusCode()).isEqualTo(200);

        assertThat(estudianteA.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/iniciar", Map.of()).statusCode())
                .isEqualTo(409);
        assertThat(estudianteA.sesion().post("/api/me/cursos/" + cursoId + "/examen/intentos/iniciar", Map.of()).statusCode())
                .isEqualTo(409);
        assertThat(estudianteB.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/iniciar", Map.of()).statusCode())
                .isEqualTo(409);
        assertThat(estudianteB.sesion().post("/api/me/cursos/" + cursoId + "/examen/intentos/iniciar", Map.of()).statusCode())
                .isEqualTo(409);

        // 8. Estudiante A solicita ampliación -> PENDIENTE no amplía automáticamente; impide duplicadas
        JsonNode solA = estudianteA.sesion().json(
                estudianteA.sesion().post("/api/me/cursos/" + cursoId + "/ampliaciones",
                        Map.of("motivo", "Tuve licencia médica y necesito terminar el examen final.")),
                201);
        String solicitudAId = solA.required("id").asText();
        assertThat(solA.required("estado").asText()).isEqualTo("PENDIENTE");
        // Duplicada pendiente bloqueada (409)
        assertThat(estudianteA.sesion().post("/api/me/cursos/" + cursoId + "/ampliaciones",
                Map.of("motivo", "Segundo intento duplicado de solicitud.")).statusCode()).isEqualTo(409);
        // Pendiente NO amplía automáticamente
        assertThat(estudianteA.sesion().post("/api/me/cursos/" + cursoId + "/examen/intentos/iniciar", Map.of()).statusCode())
                .isEqualTo(409);

        // 9. Protección frente a docente no autorizado (403) y fecha inválida (400)
        Instant nuevaFechaA = reloj.instant().plus(5, ChronoUnit.DAYS);
        assertThat(docenteAjeno.sesion().post("/api/docente/ampliaciones/" + solicitudAId + "/aprobar",
                Map.of("nuevaFechaLimite", nuevaFechaA.toString(), "comentario", "Intruso", "version", 0)).statusCode())
                .isEqualTo(403);
        assertThat(docenteAjeno.sesion().post("/api/docente/estudiantes/" + inscripcionBId + "/ampliacion",
                Map.of("nuevaFechaLimite", nuevaFechaA.toString(), "comentario", "Intruso", "version", 0)).statusCode())
                .isEqualTo(403);
        // Fecha anterior o igual al momento actual rechazada (400)
        assertThat(docente.sesion().post("/api/docente/ampliaciones/" + solicitudAId + "/aprobar",
                Map.of("nuevaFechaLimite", reloj.instant().minus(1, ChronoUnit.HOURS).toString(), "comentario", "Pasada", "version", 0))
                .statusCode()).isEqualTo(400);

        // 10. Docente propietario aprueba solicitud de A -> A puede rendir examen; B SIGUE bloqueado
        JsonNode aprobadaA = docente.sesion().json(
                docente.sesion().post("/api/docente/ampliaciones/" + solicitudAId + "/aprobar",
                        Map.of("nuevaFechaLimite", nuevaFechaA.toString(),
                                "comentario", "Aprobado por 5 días adicionales.",
                                "version", solA.required("version").asLong())),
                200);
        assertThat(aprobadaA.required("estado").asText()).isEqualTo("APROBADA");
        // No permite resolver nuevamente una solicitud ya resuelta (409)
        assertThat(docente.sesion().post("/api/docente/ampliaciones/" + solicitudAId + "/rechazar",
                Map.of("comentario", "Contradictorio", "version", aprobadaA.required("version").asLong())).statusCode())
                .isEqualTo(409);

        // Verificar A (AMPLIADO) vs B (FINALIZADO)
        JsonNode vistaAmpliadaA = estudianteA.sesion().json(estudianteA.sesion().get("/api/me/cursos/" + cursoId), 200);
        assertThat(vistaAmpliadaA.required("plazoEducativo").required("estadoEducativo").asText()).isEqualTo("AMPLIADO");
        assertThat(vistaAmpliadaA.required("plazoEducativo").required("puedeIniciarEvaluaciones").asBoolean()).isTrue();
        assertThat(vistaAmpliadaA.required("solicitudesAmpliacion").get(0).required("comentarioDocente").asText())
                .isEqualTo("Aprobado por 5 días adicionales.");

        JsonNode vistaFinalizadaB = estudianteB.sesion().json(estudianteB.sesion().get("/api/me/cursos/" + cursoId), 200);
        assertThat(vistaFinalizadaB.required("plazoEducativo").required("estadoEducativo").asText()).isEqualTo("FINALIZADO");
        assertThat(vistaFinalizadaB.required("plazoEducativo").required("puedeIniciarEvaluaciones").asBoolean()).isFalse();

        // A inicia y entrega su examen final (1 intento permitido)
        JsonNode examenIniciadoA = estudianteA.sesion().json(
                estudianteA.sesion().post("/api/me/cursos/" + cursoId + "/examen/intentos/iniciar", Map.of()), 201);
        String examenIntentoAId = examenIniciadoA.required("intentoId").asText();
        String examenActividadId = examenIniciadoA.required("actividadId").asText();
        JsonNode examenResultadoA = estudianteA.sesion().json(
                estudianteA.sesion().post("/api/me/cursos/" + cursoId + "/examen/" + examenActividadId + "/intentos/" + examenIntentoAId + "/entregar",
                        Map.of("version", examenIniciadoA.required("version").asLong(),
                                "respuestas", construirRespuestasTodas(examenIniciadoA.required("preguntas")))),
                200);
        assertThat(examenResultadoA.required("intentoId").asText()).isEqualTo(examenIntentoAId);

        // B SIGUE bloqueado para iniciar examen y práctica durante la ampliación de A
        assertThat(estudianteB.sesion().post("/api/me/cursos/" + cursoId + "/examen/intentos/iniciar", Map.of()).statusCode())
                .isEqualTo(409);
        assertThat(estudianteB.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/iniciar", Map.of()).statusCode())
                .isEqualTo(409);

        // A tampoco obtiene intentos extra al estar ampliado: su 1 intento de examen ya fue consumido (409)
        assertThat(estudianteA.sesion().post("/api/me/cursos/" + cursoId + "/examen/intentos/iniciar", Map.of()).statusCode())
                .isEqualTo(409);

        // 11. Rechazo sobre una nueva solicitud de A conserva su ampliación vigente (no revoca)
        JsonNode solA2 = estudianteA.sesion().json(
                estudianteA.sesion().post("/api/me/cursos/" + cursoId + "/ampliaciones",
                        Map.of("motivo", "Solicito dos días adicionales extra.")),
                201);
        JsonNode rechazadaA2 = docente.sesion().json(
                docente.sesion().post("/api/docente/ampliaciones/" + solA2.required("id").asText() + "/rechazar",
                        Map.of("comentario", "Con los 5 días otorgados es suficiente.", "version", solA2.required("version").asLong())),
                200);
        assertThat(rechazadaA2.required("estado").asText()).isEqualTo("RECHAZADA");
        // La ampliación vigente de A se conserva intacta
        JsonNode vistaTrasRechazoA = estudianteA.sesion().json(estudianteA.sesion().get("/api/me/cursos/" + cursoId), 200);
        assertThat(vistaTrasRechazoA.required("plazoEducativo").required("tieneAmpliacionActiva").asBoolean()).isTrue();
        assertThat(Instant.parse(vistaTrasRechazoA.required("plazoEducativo").required("fechaLimiteEfectiva").asText()))
                .isEqualTo(nuevaFechaA);

        // 12. Vencimiento del plazo individual de A -> vuelve a cerrarse (409)
        reloj.avanzar(Duration.ofDays(6));
        assertThat(estudianteA.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/iniciar", Map.of()).statusCode())
                .isEqualTo(409);
        // Resultados anteriores de A y B siguen accesibles tras el vencimiento individual
        assertThat(estudianteA.sesion().get("/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoPracticaA + "/resultado")
                .statusCode()).isEqualTo(200);
        assertThat(estudianteB.sesion().get("/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoPracticaB + "/resultado")
                .statusCode()).isEqualTo(200);

        // 13. Concesión directa de ampliación por el docente a Estudiante B sin solicitud previa
        JsonNode detalleB = docente.sesion().json(docente.sesion().get("/api/docente/estudiantes/" + inscripcionBId), 200);
        Instant nuevaFechaB = reloj.instant().plus(4, ChronoUnit.DAYS);
        JsonNode detalleBAmpliado = docente.sesion().json(
                docente.sesion().post("/api/docente/estudiantes/" + inscripcionBId + "/ampliacion",
                        Map.of("nuevaFechaLimite", nuevaFechaB.toString(),
                                "comentario", "Ampliación directa autorizada.",
                                "version", detalleB.required("version").asLong())),
                200);
        assertThat(detalleBAmpliado.required("tieneAmpliacionActiva").asBoolean()).isTrue();
        // Ahora B SÍ puede iniciar su examen final; A sigue bloqueado
        assertThat(estudianteB.sesion().post("/api/me/cursos/" + cursoId + "/examen/intentos/iniciar", Map.of()).statusCode())
                .isEqualTo(201);
        assertThat(estudianteA.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/iniciar", Map.of()).statusCode())
                .isEqualTo(409);

        // 14. Estudiante no inscrito no puede solicitar ampliación (403); curso finalizado/con historial no puede enviarse a papelera (409)
        assertThat(estudianteTardio.sesion().post("/api/me/cursos/" + cursoId + "/ampliaciones",
                Map.of("motivo", "No estoy inscrito pero intento solicitar.")).statusCode()).isEqualTo(403);
        JsonNode actualAntesEliminar = docente.sesion().json(docente.sesion().get("/api/docente/cursos/" + cursoId), 200);
        assertThat(docente.sesion().cambiar("DELETE", "/api/docente/cursos/" + cursoId + "?version="
                + actualAntesEliminar.required("version").asLong(), Map.of()).statusCode()).isEqualTo(409);
        assertThat(inscripcionAId).isNotEqualTo(inscripcionBId);
    }

    private Cuenta registrarDocente() throws Exception {
        Cuenta c = registrar();
        sql.update("INSERT INTO usuario_rol (usuario_id, rol) VALUES (?, 'DOCENTE') ON CONFLICT DO NOTHING", c.id());
        autenticar(c);
        return c;
    }

    private JsonNode crearCursoCompleto(Cuenta docente, String nombre, int semanas) throws Exception {
        JsonNode curso = docente.sesion().json(docente.sesion().post("/api/docente/cursos", Map.of(
                "nombre", nombre,
                "descripcion", "Curso sintético para validar ciclo de vida educativo.",
                "duracionSemanas", semanas,
                "seleccionesAnatomicas", List.of(Map.of("modeloId", MODELO_ANATOMICO_BASE.toString(), "estructuraIds", List.of())),
                "version", 0)), 201);
        String ruta = "/api/docente/cursos/" + curso.required("id").asText();

        docente.sesion().json(docente.sesion().post(ruta + "/practicas", Map.of(
                "titulo", "Práctica sintética " + UUID.randomUUID().toString().substring(0, 8),
                "descripcion", "Práctica evaluativa de prueba",
                "tipoPractica", "QUIZ",
                "modeloId", MODELO_ANATOMICO_BASE.toString(),
                "estructuraIds", List.of(),
                "preguntasObjetivo", 2,
                "version", 0,
                "preguntas", List.of(preguntaVf("P1 sintética"), preguntaVf("P2 sintética")))), 201);

        Map<String, Object> configBase = Map.of(
                "titulo", "Examen final sintético",
                "instrucciones", "Responde todas las preguntas.",
                "tiempoLimiteMinutos", 30,
                "intentosPermitidos", 1,
                "porcentajeAprobacion", 70,
                "version", 0);
        docente.sesion().json(docente.sesion().cambiar("PUT", ruta + "/examen", configBase), 200);
        JsonNode examenUltimo = null;
        for (int i = 1; i <= 20; i++) {
            examenUltimo = docente.sesion().json(
                    docente.sesion().post(ruta + "/examen/preguntas", preguntaVf("Pregunta de examen " + i)), 201);
        }
        docente.sesion().json(docente.sesion().post(ruta + "/examen/finalizar", Map.of(
                "titulo", "Examen final sintético",
                "instrucciones", "Responde todas las preguntas.",
                "tiempoLimiteMinutos", 30,
                "intentosPermitidos", 1,
                "porcentajeAprobacion", 70,
                "version", examenUltimo.required("version").asLong())), 200);

        return docente.sesion().json(docente.sesion().get(ruta), 200);
    }

    private JsonNode cambiarEstadoCurso(Cuenta docente, String cursoId, long version, String estado) throws Exception {
        return docente.sesion().json(
                docente.sesion().cambiar("PATCH", "/api/docente/cursos/" + cursoId + "/estado",
                        Map.of("version", version, "estado", estado)),
                200);
    }

    private String completarPracticaUnificada(Cuenta estudiante, String cursoId) throws Exception {
        JsonNode activo = estudiante.sesion().json(
                estudiante.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/iniciar", Map.of()), 201);
        String intentoId = activo.required("intentoId").asText();
        JsonNode res = estudiante.sesion().json(
                estudiante.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/" + intentoId + "/entregar",
                        Map.of("version", activo.required("version").asLong(),
                                "respuestas", construirRespuestasTodas(activo.required("preguntas")))),
                200);
        assertThat(res.required("intentoId").asText()).isEqualTo(intentoId);
        return intentoId;
    }

    private List<Map<String, Object>> construirRespuestasTodas(JsonNode preguntas) {
        List<Map<String, Object>> lista = new ArrayList<>();
        for (JsonNode p : preguntas) {
            String pid = p.has("preguntaId") ? p.required("preguntaId").asText() : p.required("id").asText();
            JsonNode primeraOp = p.required("opciones").get(0);
            String opId = primeraOp.has("opcionId") ? primeraOp.required("opcionId").asText() : primeraOp.required("id").asText();
            lista.add(Map.of(
                    "preguntaId", pid,
                    "opcionIds", List.of(opId)));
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

    private JsonNode buscarCursoEnLista(JsonNode items, String cursoId) {
        for (JsonNode item : items) {
            if (cursoId.equals(item.path("id").asText())) {
                return item;
            }
        }
        return null;
    }
}
