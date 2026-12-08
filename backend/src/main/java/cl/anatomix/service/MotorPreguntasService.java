package cl.anatomix.service;

import cl.anatomix.dto.PreguntaMotorIn;
import cl.anatomix.dto.PreguntaMotorOut;
import cl.anatomix.dto.RespuestaEvaluacionIn;
import cl.anatomix.entity.Actividad;
import cl.anatomix.entity.OpcionRespuesta;
import cl.anatomix.entity.Pregunta;
import cl.anatomix.entity.RespuestaIntento;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Contrato del motor común de validación, construcción, serialización segura y corrección
 * determinista de preguntas.
 *
 * <p>Compartido por actividades generales, prácticas de curso y examen final para las modalidades
 * soportadas ({@code ALTERNATIVAS} con selección única o múltiple y {@code VERDADERO_FALSO}).
 */
public interface MotorPreguntasService {

    /**
     * Resultado determinista calculado en servidor para un conjunto de respuestas evaluadas.
     *
     * @param puntajeObtenido suma de puntos de las preguntas respondidas con exactitud.
     * @param puntajeMaximo suma total de puntos posibles de la actividad.
     * @param respuestas entidades {@link RespuestaIntento} ya calificadas en orden de pregunta.
     */
    record ResultadoCorreccion(
            BigDecimal puntajeObtenido,
            BigDecimal puntajeMaximo,
            List<RespuestaIntento> respuestas) {}

    /**
     * Resultado determinista de evaluar una pregunta individual del motor común.
     *
     * @param seleccionadas entidades {@link OpcionRespuesta} validadas y seleccionadas por el estudiante.
     * @param correcta {@code true} si el conjunto seleccionado coincide exactamente con las opciones correctas.
     * @param puntos puntaje obtenido ({@code pregunta.getPuntos()} si es correcta o {@code 0} en caso contrario).
     */
    record ResultadoPregunta(
            List<OpcionRespuesta> seleccionadas,
            boolean correcta,
            BigDecimal puntos) {}

    /**
     * Valida la estructura, puntaje y alternativas de una pregunta individual del motor común.
     *
     * @param pregunta definición de entrada de la pregunta.
     * @throws org.springframework.web.server.ResponseStatusException 400 si el tipo, enunciado, puntaje o conjunto de opciones incumplen las reglas del motor.
     */
    void validarPregunta(PreguntaMotorIn pregunta);

    /**
     * Valida una lista completa de preguntas comprobando cardinalidad y unicidad de enunciados.
     *
     * @param preguntas lista de preguntas a validar.
     * @param min cantidad mínima requerida.
     * @param max cantidad máxima permitida.
     * @throws org.springframework.web.server.ResponseStatusException 400 si la cantidad está fuera de rango, alguna pregunta es inválida o hay enunciados repetidos.
     */
    void validarListaPreguntas(List<PreguntaMotorIn> preguntas, int min, int max);

    /**
     * Construye una entidad {@link Pregunta} y sus {@code OpcionRespuesta} en el orden indicado.
     *
     * @param entrada datos validados de la pregunta.
     * @param orden índice secuencial de la pregunta dentro de la actividad.
     * @return nueva instancia de {@link Pregunta} con sus opciones pobladas.
     */
    Pregunta construirPregunta(PreguntaMotorIn entrada, int orden);

    /**
     * Construye una lista de preguntas asignando orden secuencial desde {@code 0} hasta {@code n - 1}.
     *
     * @param entradas lista ordenada de preguntas de entrada.
     * @return lista de entidades {@link Pregunta} listas para asociar a una actividad.
     */
    List<Pregunta> construirPreguntas(List<PreguntaMotorIn> entradas);

    /**
     * Aplica cambios validados sobre una pregunta existente conservando su identificador y orden.
     *
     * @param destino entidad {@link Pregunta} a actualizar.
     * @param entrada nuevos datos y opciones de la pregunta.
     */
    void aplicarCambiosEnPregunta(Pregunta destino, PreguntaMotorIn entrada);

    /**
     * Deriva la modalidad de práctica ({@code QUIZ}, {@code VERDADERO_FALSO} o {@code MIXTA}) a partir de sus preguntas.
     *
     * @param entradas lista de preguntas configuradas.
     * @param fallback valor de respaldo cuando la lista está vacía.
     * @return modalidad práctica resultante.
     */
    String derivarTipoPractica(List<PreguntaMotorIn> entradas, String fallback);

    /**
     * Serializa una pregunta a DTO ocultando marcas de corrección y explicación cuando {@code incluirSolucion} es {@code false}.
     *
     * @param pregunta entidad {@link Pregunta} a mapear.
     * @param incluirSolucion {@code true} para vista docente o retroalimentación autorizada; {@code false} durante intentos activos.
     * @return representación DTO de la pregunta y sus opciones ordenadas.
     */
    PreguntaMotorOut mapearSalida(Pregunta pregunta, boolean incluirSolucion);

    /**
     * Calcula el puntaje máximo total sumando el puntaje configurado de todas las preguntas de la actividad.
     *
     * @param actividad actividad cuyas preguntas se suman.
     * @return suma total en {@link BigDecimal} ({@code 0} si no tiene preguntas).
     */
    BigDecimal calcularPuntajeMaximo(Actividad actividad);

    /**
     * Corrige de manera determinista en backend las respuestas enviadas para una actividad o examen.
     *
     * <p>Aplica coincidencia exacta con el conjunto de opciones correctas sin puntuación parcial
     * arbitraria ni confianza en cálculos del cliente.
     *
     * @param actividad actividad evaluada con sus preguntas y claves cargadas.
     * @param respuestasIn respuestas seleccionadas por el estudiante.
     * @param exigirTodasRespondidas si es {@code true}, rechaza entregas con preguntas sin responder.
     * @return resultado calificado con puntaje obtenido, máximo y detalle por pregunta.
     * @throws org.springframework.web.server.ResponseStatusException 400 si hay preguntas ajenas, duplicadas, opciones inválidas o preguntas sin responder cuando son obligatorias.
     */
    ResultadoCorreccion corregirRespuestas(Actividad actividad, List<RespuestaEvaluacionIn> respuestasIn,
            boolean exigirTodasRespondidas);

    ResultadoCorreccion corregirRespuestas(Actividad actividad, List<RespuestaEvaluacionIn> respuestasIn,
            boolean exigirTodasRespondidas, int politicaPuntuacion);

    /**
     * Valida la pertenencia, unicidad y cardinalidad de las opciones seleccionadas para una pregunta.
     *
     * @param pregunta entidad {@link Pregunta} con sus opciones cargadas.
     * @param elegidasIds identificadores de opciones seleccionadas.
     * @param obligatoria si es {@code true}, exige al menos una opción seleccionada.
     * @return lista ordenada de entidades {@link OpcionRespuesta} válidas.
     * @throws org.springframework.web.server.ResponseStatusException 400 si hay opciones repetidas, ajenas, múltiples en pregunta simple o faltantes cuando es obligatoria.
     */
    List<OpcionRespuesta> validarOpcionesSeleccionadas(Pregunta pregunta, List<UUID> elegidasIds, boolean obligatoria);

    /**
     * Valida las opciones seleccionadas y aplica la calificación determinista exacta sobre una pregunta.
     *
     * @param pregunta entidad {@link Pregunta} con sus opciones cargadas.
     * @param elegidasIds identificadores de opciones seleccionadas.
     * @param obligatoria si es {@code true}, exige al menos una opción seleccionada.
     * @return resultado evaluado con opciones validadas, indicador de acierto y puntaje.
     */
    ResultadoPregunta evaluarPregunta(Pregunta pregunta, List<UUID> elegidasIds, boolean obligatoria);

    ResultadoPregunta evaluarPregunta(Pregunta pregunta, List<UUID> elegidasIds, boolean obligatoria,
            int politicaPuntuacion);

    /**
     * Valida y construye las entidades {@link RespuestaIntento} en borrador para un intento activo.
     *
     * @param actividad actividad cuyas preguntas se están respondiendo.
     * @param entradas respuestas parciales enviadas por el estudiante.
     * @return lista de entidades {@link RespuestaIntento} en borrador sin calificar.
     * @throws org.springframework.web.server.ResponseStatusException 400 si alguna pregunta u opción no es válida o se repite.
     */
    List<RespuestaIntento> construirBorradorRespuestas(Actividad actividad, List<RespuestaEvaluacionIn> entradas);

    /**
     * Comprueba que no exista otra pregunta con el mismo enunciado normalizado dentro de la actividad.
     *
     * @param actividad actividad donde se verifica la unicidad.
     * @param enunciado enunciado propuesto.
     * @param preguntaIdExcluida identificador opcional de pregunta a excluir (en edición).
     * @throws org.springframework.web.server.ResponseStatusException 409 si ya existe otra pregunta con el mismo enunciado.
     */
    void verificarEnunciadoUnicoEnActividad(Actividad actividad, String enunciado, UUID preguntaIdExcluida);
}
