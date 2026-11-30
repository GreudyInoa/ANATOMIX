package cl.anatomix.validation;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;

import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.ElementType.PARAMETER;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

/** Valida que el contenido educativo enriquecido o plano contenga texto visible real tras sanitización XSS. */
@Target({FIELD, PARAMETER})
@Retention(RUNTIME)
@Constraint(validatedBy = ContenidoEducativoValido.Validador.class)
public @interface ContenidoEducativoValido {
    int minVisible() default 3;
    int maxVisible() default 12000;
    int maxBruto() default 25000;
    String message() default "Ingresa un contenido educativo válido de entre {minVisible} y {maxVisible} caracteres visibles.";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};

    class Validador implements ConstraintValidator<ContenidoEducativoValido, String> {
        private int minVisible;
        private int maxVisible;
        private int maxBruto;

        @Override
        public void initialize(ContenidoEducativoValido regla) {
            this.minVisible = regla.minVisible();
            this.maxVisible = regla.maxVisible();
            this.maxBruto = regla.maxBruto();
        }

        @Override
        public boolean isValid(String valor, ConstraintValidatorContext context) {
            if (valor == null) {
                return false;
            }
            if (valor.length() > maxBruto) {
                return false;
            }
            String limpio = SanitizadorApunteHtml.sanitizar(valor);
            String textoVisible = SanitizadorApunteHtml.extraerTextoVisible(limpio);
            int longitud = textoVisible.codePointCount(0, textoVisible.length());
            return longitud >= minVisible && longitud <= maxVisible;
        }
    }
}
