package cl.anatomix.entity;

import java.util.Locale;

/**
 * Modalidades de pregunta soportadas en el motor común de ANATOMIX.
 * En el alcance EVA2 solo {@link #ALTERNATIVAS} y {@link #VERDADERO_FALSO} están habilitadas
 * funcionalmente; las modalidades futuras se incorporarán en este registro sin duplicar el motor.
 */
public enum TipoPregunta {
    ALTERNATIVAS,
    VERDADERO_FALSO;

    public static TipoPregunta desdeCodigo(String codigo) {
        if (codigo == null || codigo.isBlank()) {
            return ALTERNATIVAS;
        }
        String normalizado = codigo.trim().toUpperCase(Locale.ROOT);
        if ("QUIZ".equals(normalizado)) {
            return ALTERNATIVAS;
        }
        try {
            return TipoPregunta.valueOf(normalizado);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException(
                    "Modalidad de pregunta no habilitada. Usa Alternativas o Verdadero/Falso.");
        }
    }
}
