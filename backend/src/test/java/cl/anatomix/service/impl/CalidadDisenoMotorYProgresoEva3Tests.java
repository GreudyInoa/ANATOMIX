package cl.anatomix.service.impl;

import cl.anatomix.dto.PreguntaMotorIn;
import cl.anatomix.dto.RespuestaEvaluacionIn;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.FichaAsignada;
import cl.anatomix.entity.IntentoActividad;
import cl.anatomix.entity.OpcionRespuesta;
import cl.anatomix.entity.Pregunta;
import cl.anatomix.entity.RecursoCurso;
import cl.anatomix.entity.RecursoEducativo;
import cl.anatomix.entity.RespuestaIntento;
import cl.anatomix.entity.VideoEducativo;
import cl.anatomix.service.MotorPreguntasService;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Pruebas unitarias deterministas de regresión para las refactorizaciones de calidad de diseño:
 * motor común de preguntas, cálculo académico unificado de progreso/examen y contrato polimórfico
 * LSP de {@link RecursoEducativo}.
 */
class CalidadDisenoMotorYProgresoEva3Tests {
    private final MotorPreguntasServiceImpl motor = new MotorPreguntasServiceImpl();

    @Test
    void motorEvaluaSeleccionMultipleExactaYConstruyeBorradoresSinDuplicarReglas() {
        Pregunta multiple = motor.construirPregunta(new PreguntaMotorIn(
                "ALTERNATIVAS",
                "¿Qué estructuras pertenecen a la túnica fibrosa?",
                "Córnea y esclerótica forman la capa externa.",
                new BigDecimal("4.00"),
                true,
                List.of(
                        new PreguntaMotorIn.OpcionIn("Córnea", true),
                        new PreguntaMotorIn.OpcionIn("Esclerótica", true),
                        new PreguntaMotorIn.OpcionIn("Retina", false))), 0);

        List<OpcionRespuesta> opciones = multiple.getOpciones();
        UUID idCornea = opciones.get(0).getId();
        UUID idEsclerotica = opciones.get(1).getId();
        UUID idRetina = opciones.get(2).getId();

        MotorPreguntasService.ResultadoPregunta exacta = motor.evaluarPregunta(
                multiple, List.of(idCornea, idEsclerotica), true);
        assertThat(exacta.correcta()).isTrue();
        assertThat(exacta.puntos()).isEqualByComparingTo("4.00");

        MotorPreguntasService.ResultadoPregunta parcial = motor.evaluarPregunta(
                multiple, List.of(idCornea), true);
        assertThat(parcial.correcta()).isFalse();
        assertThat(parcial.puntos()).isEqualByComparingTo("0");

        assertThatThrownBy(() -> motor.validarOpcionesSeleccionadas(multiple, List.of(idCornea, idCornea), true))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThatThrownBy(() -> motor.validarOpcionesSeleccionadas(multiple, List.of(UUID.randomUUID()), true))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThatThrownBy(() -> motor.validarOpcionesSeleccionadas(multiple, List.of(), true))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThat(motor.validarOpcionesSeleccionadas(multiple, List.of(), false)).isEmpty();

        Actividad actividad = new Actividad(UUID.randomUUID(), "Actividad motor", "Descripción");
        actividad.reemplazarPreguntas(List.of(multiple));

        List<RespuestaIntento> borrador = motor.construirBorradorRespuestas(
                actividad, List.of(new RespuestaEvaluacionIn(multiple.getId(), List.of(idCornea, idRetina))));
        assertThat(borrador).hasSize(1);
        assertThat(borrador.getFirst().getOpcionesSeleccionadas()).hasSize(2);
        assertThat(borrador.getFirst().isCorrecta()).isFalse();
        assertThat(borrador.getFirst().getPuntos()).isEqualByComparingTo("0");

        assertThatThrownBy(() -> motor.construirBorradorRespuestas(
                actividad, List.of(new RespuestaEvaluacionIn(UUID.randomUUID(), List.of(idCornea)))))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void motorRechazaMultiplesOpcionesEnPreguntaSimple() {
        Pregunta simple = motor.construirPregunta(new PreguntaMotorIn(
                "VERDADERO_FALSO",
                "La córnea es transparente.",
                "Permite el paso de la luz.",
                new BigDecimal("2.00"),
                false,
                List.of(
                        new PreguntaMotorIn.OpcionIn("Verdadero", true),
                        new PreguntaMotorIn.OpcionIn("Falso", false))), 0);

        UUID idVerdadero = simple.getOpciones().get(0).getId();
        UUID idFalso = simple.getOpciones().get(1).getId();

        assertThatThrownBy(() -> motor.validarOpcionesSeleccionadas(simple, List.of(idVerdadero, idFalso), true))
                .isInstanceOf(ResponseStatusException.class)
                .extracting(ex -> ((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void calculadoraProgresoCursoUnificaPorcentajesProgresoYAprobacionDeExamen() {
        assertThat(CalculadoraProgresoCurso.calcularPorcentajeEntero(new BigDecimal("7"), new BigDecimal("10")))
                .isEqualTo(70);
        assertThat(CalculadoraProgresoCurso.calcularPorcentajeEntero(new BigDecimal("5"), BigDecimal.ZERO))
                .isNull();
        assertThat(CalculadoraProgresoCurso.calcularPorcentajeDecimal(new BigDecimal("2"), new BigDecimal("3")))
                .isEqualByComparingTo("66.67");

        CalculadoraProgresoCurso.CalculoProgreso sinEvaluables =
                CalculadoraProgresoCurso.calcularProgreso(0, 0, false, false, 0);
        assertThat(sinEvaluables.estado()).isEqualTo(CalculadoraProgresoCurso.PROGRESO_NO_DISPONIBLE);
        assertThat(sinEvaluables.porcentaje()).isNull();

        CalculadoraProgresoCurso.CalculoProgreso sinActividad =
                CalculadoraProgresoCurso.calcularProgreso(1, 0, true, false, 0);
        assertThat(sinActividad.estado()).isEqualTo(CalculadoraProgresoCurso.PROGRESO_SIN_ACTIVIDAD);

        CalculadoraProgresoCurso.CalculoProgreso mitad =
                CalculadoraProgresoCurso.calcularProgreso(1, 1, true, false, 1);
        assertThat(mitad.estado()).isEqualTo(CalculadoraProgresoCurso.PROGRESO_CON_PROGRESO);
        assertThat(mitad.porcentaje()).isEqualTo(50);

        Actividad examenSinUmbral = Actividad.crearExamenParaCurso(
                UUID.randomUUID(), UUID.randomUUID(), "Examen", "", 40, 2, null);
        Instant t1 = Instant.parse("2026-12-01T10:00:00Z");
        Instant t2 = Instant.parse("2026-12-01T12:00:00Z");

        CalculadoraProgresoCurso.EvaluacionExamen pendiente = CalculadoraProgresoCurso.evaluarExamen(
                examenSinUmbral, List.of(), new BigDecimal("10"));
        assertThat(pendiente.estado()).isEqualTo(CalculadoraProgresoCurso.EXAMEN_PENDIENTE);
        assertThat(pendiente.cantidadEntregados()).isZero();

        CalculadoraProgresoCurso.EvaluacionExamen aprobado = CalculadoraProgresoCurso.evaluarExamen(
                examenSinUmbral,
                List.of(
                        new CalculadoraProgresoCurso.IntentoExamenDatos(
                                IntentoActividad.ESTADO_ENTREGADO, new BigDecimal("6.00"), new BigDecimal("10.00"),
                                false, t1, t1),
                        new CalculadoraProgresoCurso.IntentoExamenDatos(
                                IntentoActividad.ESTADO_ENTREGADO, new BigDecimal("7.00"), new BigDecimal("10.00"),
                                null, t2, t2)),
                new BigDecimal("10.00"));
        assertThat(aprobado.estado()).isEqualTo(CalculadoraProgresoCurso.EXAMEN_APROBADO);
        assertThat(aprobado.cantidadEntregados()).isEqualTo(2);
        assertThat(aprobado.mejorPorcentaje()).isEqualTo(70);
        assertThat(aprobado.mejorPuntaje()).isEqualByComparingTo("7.00");
        assertThat(aprobado.ultimoIntentoEn()).isEqualTo(t2);
    }

    @Test
    void subtiposRecursoEducativoCumplenContratoPolimorficoLspDeUnidadYRestauracion() {
        UUID actor = UUID.randomUUID();
        UUID restaurador = UUID.randomUUID();
        UUID cursoId = UUID.randomUUID();
        UUID unidadId = UUID.randomUUID();

        Actividad actividad = Actividad.crearGeneralAdmin(
                actor, "Actividad ojo", "Desc", Actividad.PRACTICA_QUIZ, unidadId, null, Set.of());
        VideoEducativo video = VideoEducativo.crear(
                actor, "Video ojo", "Desc", unidadId, null, null,
                "https://www.youtube.com/watch?v=syaQgmxb5i0", "syaQgmxb5i0", "Fuente", "CC-BY", true);
        FichaAsignada ficha = FichaAsignada.crear(
                actor, cursoId, UUID.randomUUID(), UUID.randomUUID(),
                "Ficha", "Resumen", "<p>Contenido válido</p>", unidadId, null, null, true);
        RecursoCurso material = RecursoCurso.crearArchivo(
                actor, cursoId, "Guía", "Desc", null, null,
                cursoId + "/doc.bin", "guia.pdf", "application/pdf", 120L, "0".repeat(64));

        actividad.eliminar(actor);
        video.eliminar(actor);
        ficha.eliminarLogicamente(actor);
        material.eliminar(actor);

        assertThat(material.getRutaPrivada()).isNull();

        List<RecursoEducativo> recursos = List.of(actividad, video, ficha, material);
        for (RecursoEducativo r : recursos) {
            assertThat(r.getEstado()).isEqualTo(RecursoEducativo.ESTADO_ELIMINADA);
            assertThat(r.getEliminadoEn()).isNotNull();
            assertThat(r.getEliminadoPor()).isEqualTo(actor);
            assertThat(r.getActualizadoPor()).isEqualTo(actor);
        }

        assertThat(actividad.getUnidadId()).isEqualTo(unidadId);
        assertThat(video.getUnidadId()).isEqualTo(unidadId);
        assertThat(ficha.getUnidadId()).isEqualTo(unidadId);
        assertThat(material.getUnidadId()).isNull();

        for (RecursoEducativo r : List.of(actividad, video, ficha)) {
            r.restaurarABorrador(restaurador);
            assertThat(r.getEstado()).isEqualTo(RecursoEducativo.ESTADO_BORRADOR);
            assertThat(r.getEliminadoEn()).isNull();
            assertThat(r.getEliminadoPor()).isNull();
            assertThat(r.getActualizadoPor()).isEqualTo(restaurador);
        }
    }
}
