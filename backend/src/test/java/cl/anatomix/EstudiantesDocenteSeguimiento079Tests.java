package cl.anatomix;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class EstudiantesDocenteSeguimiento079Tests extends PruebasHttp {

    private static final UUID MODELO_BASE = UUID.fromString("00000000-0000-0000-0000-000000000101");

    @Test
    void seguimientoRealMultiorganoOrdenYConteoPreguntasSinEntregas() throws Exception {
        Cuenta docente = registrarDocente();
        Cuenta estZ = registrarConNombre("Zoe Morales");
        Cuenta estA = registrarConNombre("Ana Paredes");

        // Crear segundo modelo anatómico sintético para probar curso multi-órgano
        UUID unidadExtraId = UUID.randomUUID();
        UUID modeloExtraId = UUID.randomUUID();
        String slugExtra = "corazon-sintetico-" + unidadExtraId.toString().substring(0, 6);
        sql.update("INSERT INTO unidad_anatomica (id, nombre, slug, estado) VALUES (?, ?, ?, 'DISPONIBLE')",
                unidadExtraId, "Corazón sintético", slugExtra);
        sql.update("""
                INSERT INTO modelo_anatomico (id, unidad_id, ruta_privada, formato, autor, licencia,
                    version_activo, bytes, sha256, estado)
                VALUES (?, ?, ?, 'GLB', 'Prueba', 'CC BY 4.0', '1.0.0', 2048, ?, 'DISPONIBLE')
                """, modeloExtraId, unidadExtraId, "exports/" + slugExtra + ".glb", "b".repeat(64));

        // Crear curso con 2 modelos y 2 prácticas de distinta cantidad de preguntas (3 y 5 = 8 total)
        JsonNode curso = docente.sesion().json(docente.sesion().post("/api/docente/cursos", Map.of(
                "nombre", "Curso Seguimiento Multi-órgano",
                "descripcion", "Prueba real de conteo de preguntas y ordenamiento",
                "duracionSemanas", 3,
                "seleccionesAnatomicas", List.of(
                        Map.of("modeloId", MODELO_BASE.toString(), "estructuraIds", List.of()),
                        Map.of("modeloId", modeloExtraId.toString(), "estructuraIds", List.of())),
                "version", 0)), 201);
        String cursoId = curso.required("id").asText();
        String rutaCurso = "/api/docente/cursos/" + cursoId;

        docente.sesion().json(docente.sesion().post(rutaCurso + "/practicas", Map.of(
                "titulo", "Práctica A (3 preguntas)",
                "descripcion", "Primera práctica",
                "tipoPractica", "QUIZ",
                "modeloId", MODELO_BASE.toString(),
                "estructuraIds", List.of(),
                "preguntasObjetivo", 3,
                "version", 0,
                "preguntas", List.of(preguntaVf("P1"), preguntaVf("P2"), preguntaVf("P3")))), 201);

        docente.sesion().json(docente.sesion().post(rutaCurso + "/practicas", Map.of(
                "titulo", "Práctica B (5 preguntas)",
                "descripcion", "Segunda práctica",
                "tipoPractica", "QUIZ",
                "modeloId", modeloExtraId.toString(),
                "estructuraIds", List.of(),
                "preguntasObjetivo", 5,
                "version", 0,
                "preguntas", List.of(preguntaVf("Q1"), preguntaVf("Q2"), preguntaVf("Q3"), preguntaVf("Q4"), preguntaVf("Q5")))), 201);

        // Configurar y finalizar examen de 20 preguntas
        docente.sesion().json(docente.sesion().cambiar("PUT", rutaCurso + "/examen", Map.of(
                "titulo", "Examen final multi-órgano",
                "instrucciones", "Responde",
                "tiempoLimiteMinutos", 30,
                "intentosPermitidos", 1,
                "porcentajeAprobacion", 70,
                "version", 0)), 200);
        JsonNode ultimoEx = null;
        for (int i = 1; i <= 20; i++) {
            ultimoEx = docente.sesion().json(docente.sesion().post(rutaCurso + "/examen/preguntas", preguntaVf("Ex " + i)), 201);
        }
        docente.sesion().json(docente.sesion().post(rutaCurso + "/examen/finalizar", Map.of(
                "titulo", "Examen final multi-órgano",
                "instrucciones", "Responde",
                "tiempoLimiteMinutos", 30,
                "intentosPermitidos", 1,
                "porcentajeAprobacion", 70,
                "version", ultimoEx.required("version").asLong())), 200);

        // Publicar e inscribir a Zoe primero y luego a Ana
        JsonNode actual = docente.sesion().json(docente.sesion().get(rutaCurso), 200);
        docente.sesion().json(docente.sesion().cambiar("PATCH", rutaCurso + "/estado",
                Map.of("version", actual.required("version").asLong(), "estado", "PUBLICADO")), 200);
        String codigo = docente.sesion().json(docente.sesion().get(rutaCurso + "/invitacion"), 200)
                .required("codigo").asText();

        JsonNode inscZ = estZ.sesion().json(estZ.sesion().post("/api/me/inscripciones", Map.of("codigo", codigo)), 201);
        JsonNode inscA = estA.sesion().json(estA.sesion().post("/api/me/inscripciones", Map.of("codigo", codigo)), 201);
        String inscAId = inscA.required("inscripcionId").asText();
        String inscZId = inscZ.required("inscripcionId").asText();

        // 1. Verificar orden real nombre_asc (Ana antes que Zoe) y nombre_desc (Zoe antes que Ana)
        JsonNode asc = docente.sesion().json(
                docente.sesion().get("/api/docente/estudiantes?cursoId=" + cursoId + "&orden=nombre_asc"), 200);
        assertThat(asc.required("items").get(0).required("nombre").asText()).isEqualTo("Ana Paredes");
        assertThat(asc.required("items").get(1).required("nombre").asText()).isEqualTo("Zoe Morales");
        assertThat(asc.required("items").get(0).required("practicasTotal").asInt()).isEqualTo(2);
        assertThat(asc.required("items").get(0).required("practicasCompletadas").asInt()).isZero();

        JsonNode desc = docente.sesion().json(
                docente.sesion().get("/api/docente/estudiantes?cursoId=" + cursoId + "&orden=nombre_desc"), 200);
        assertThat(desc.required("items").get(0).required("nombre").asText()).isEqualTo("Zoe Morales");
        assertThat(desc.required("items").get(1).required("nombre").asText()).isEqualTo("Ana Paredes");

        // 2. Detalle de Ana SIN entregas -> cantidadPreguntas real (3 y 5, total 8), NUNCA 0 ni 0%
        JsonNode detalleSinEntregas = docente.sesion().json(
                docente.sesion().get("/api/docente/estudiantes/" + inscAId), 200);
        assertThat(detalleSinEntregas.required("practicaUnificada").required("totalPreguntas").asInt()).isEqualTo(8);
        assertThat(detalleSinEntregas.required("practicas")).hasSize(2);
        assertThat(detalleSinEntregas.required("practicas").get(0).required("cantidadPreguntas").asInt()).isEqualTo(3);
        assertThat(detalleSinEntregas.required("practicas").get(0).required("estado").asText()).isEqualTo("SIN_INTENTOS");
        assertThat(detalleSinEntregas.required("practicas").get(0).get("mejorPorcentaje").isNull()).isTrue();
        assertThat(detalleSinEntregas.required("practicas").get(1).required("cantidadPreguntas").asInt()).isEqualTo(5);
        assertThat(detalleSinEntregas.required("practicas").get(1).required("modeloNombre").asText()).isEqualTo("Corazón sintético");
        assertThat(detalleSinEntregas.required("examenFinal").required("estado").asText()).isEqualTo("PENDIENTE");

        // 3. Ana entrega la práctica unificada e inicia (sin entregar) el examen final -> 2 de 2 prácticas + examen EN_CURSO
        JsonNode practicaActiva = estA.sesion().json(
                estA.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/iniciar", Map.of()), 201);
        List<Map<String, Object>> respuestas = new ArrayList<>();
        for (JsonNode p : practicaActiva.required("preguntas")) {
            respuestas.add(Map.of(
                    "preguntaId", p.required("preguntaId").asText(),
                    "opcionIds", List.of(p.required("opciones").get(0).required("id").asText())));
        }
        estA.sesion().json(
                estA.sesion().post("/api/me/cursos/" + cursoId + "/practica/intentos/"
                        + practicaActiva.required("intentoId").asText() + "/entregar",
                        Map.of("version", practicaActiva.required("version").asLong(), "respuestas", respuestas)),
                200);
        estA.sesion().json(
                estA.sesion().post("/api/me/cursos/" + cursoId + "/examen/intentos/iniciar", Map.of()), 201);

        JsonNode detalleConResultados = docente.sesion().json(
                docente.sesion().get("/api/docente/estudiantes/" + inscAId), 200);
        assertThat(detalleConResultados.required("practicasTotal").asInt()).isEqualTo(2);
        assertThat(detalleConResultados.required("practicasCompletadas").asInt()).isEqualTo(2);
        assertThat(detalleConResultados.required("practicas").get(0).required("estado").asText()).isEqualTo("COMPLETADA");
        assertThat(detalleConResultados.required("practicas").get(0).required("mejorPorcentaje").asInt()).isEqualTo(100);
        assertThat(detalleConResultados.required("practicas").get(1).required("estado").asText()).isEqualTo("COMPLETADA");
        assertThat(detalleConResultados.required("examenFinal").required("estado").asText()).isEqualTo("EN_CURSO");

        // Zoe sigue en 0 de 2 prácticas sin verse afectada
        JsonNode detalleZoe = docente.sesion().json(
                docente.sesion().get("/api/docente/estudiantes/" + inscZId), 200);
        assertThat(detalleZoe.required("practicasCompletadas").asInt()).isZero();
        assertThat(detalleZoe.required("examenFinal").required("estado").asText()).isEqualTo("PENDIENTE");
    }

    private Cuenta registrarDocente() throws Exception {
        Cuenta c = registrar();
        sql.update("INSERT INTO usuario_rol (usuario_id, rol) VALUES (?, 'DOCENTE') ON CONFLICT DO NOTHING", c.id());
        autenticar(c);
        return c;
    }

    private Cuenta registrarConNombre(String nombre) throws Exception {
        String email = correoNuevo();
        String password = UUID.randomUUID().toString();
        var cliente = navegador();
        cliente.renovarCsrf();
        var resp = cliente.post("/api/auth/registro", Map.of("nombre", nombre, "email", email, "password", password));
        UUID id = UUID.fromString(cliente.json(resp, 201).required("usuarioId").asText());
        Cuenta cuenta = new Cuenta(id, email, password, cliente);
        autenticar(cuenta);
        return cuenta;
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
