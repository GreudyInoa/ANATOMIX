package cl.anatomix.service;

import cl.anatomix.dto.PreguntaMotorIn;
import cl.anatomix.dto.PreguntaMotorOut;
import cl.anatomix.dto.RespuestaEvaluacionIn;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.Pregunta;
import cl.anatomix.entity.RespuestaIntento;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Motor común de validación, construcción, serialización segura y corrección determinista de preguntas.
 * Compartido por Prácticas y Examen final para el alcance EVA2 (Alternativas y Verdadero/Falso).
 */
public interface MotorPreguntasService {

    /** Resultado determinista calculado en servidor para un conjunto de respuestas. */
    record ResultadoCorreccion(
            BigDecimal puntajeObtenido,
            BigDecimal puntajeMaximo,
            List<RespuestaIntento> respuestas) {}

    /** Valida una pregunta individual del motor común. */
    void validarPregunta(PreguntaMotorIn pregunta);

    /** Valida una lista completa de preguntas comprobando cantidad y ausencia de enunciados duplicados. */
    void validarListaPreguntas(List<PreguntaMotorIn> preguntas, int min, int max);

    /** Construye una entidad {@link Pregunta} y sus {@code OpcionRespuesta} validadas. */
    Pregunta construirPregunta(PreguntaMotorIn entrada, int orden);

    /** Construye una lista ordenada de preguntas con orden secuencial 0..n-1. */
    List<Pregunta> construirPreguntas(List<PreguntaMotorIn> entradas);

    /** Aplica cambios validados sobre una pregunta existente sin alterar su identidad ni su orden. */
    void aplicarCambiosEnPregunta(Pregunta destino, PreguntaMotorIn entrada);

    /** Deriva el tipo de práctica (QUIZ, VERDADERO_FALSO o MIXTA) a partir de sus preguntas. */
    String derivarTipoPractica(List<PreguntaMotorIn> entradas, String fallback);

    /** Mapea una pregunta ocultando claves y retroalimentación cuando {@code incluirSolucion} es {@code false}. */
    PreguntaMotorOut mapearSalida(Pregunta pregunta, boolean incluirSolucion);

    /** Calcula el puntaje máximo total de una actividad a partir de sus preguntas. */
    BigDecimal calcularPuntajeMaximo(Actividad actividad);

    /**
     * Corrige de manera determinista las respuestas de una actividad/examen en backend.
     * No admite puntuación parcial arbitraria ni confía en datos de puntaje del frontend.
     */
    ResultadoCorreccion corregirRespuestas(Actividad actividad, List<RespuestaEvaluacionIn> respuestasIn,
            boolean exigirTodasRespondidas);

    /** Valida que no exista otro enunciado repetido en la actividad (excluyendo opcionalmente un ID). */
    void verificarEnunciadoUnicoEnActividad(Actividad actividad, String enunciado, UUID preguntaIdExcluida);
}
