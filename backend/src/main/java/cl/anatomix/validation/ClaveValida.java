package cl.anatomix.validation;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;
import java.lang.annotation.Retention;
import java.lang.annotation.Target;
import java.nio.charset.StandardCharsets;

import static java.lang.annotation.ElementType.FIELD;
import static java.lang.annotation.ElementType.PARAMETER;
import static java.lang.annotation.RetentionPolicy.RUNTIME;

/** BCrypt procesa como máximo 72 bytes, incluso si la entrada tiene menos caracteres. */
@Target({FIELD, PARAMETER})
@Retention(RUNTIME)
@Constraint(validatedBy = ClaveValida.Validador.class)
public @interface ClaveValida {
    int minimo() default 1;
    String message() default "La contraseña debe tener entre {minimo} caracteres y 72 bytes UTF-8.";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};

    class Validador implements ConstraintValidator<ClaveValida, String> {
        private int minimo;

        @Override
        public void initialize(ClaveValida regla) {
            minimo = regla.minimo();
        }

        @Override
        public boolean isValid(String valor, ConstraintValidatorContext context) {
            return valor == null || (valor.length() <= 72 && valor.codePointCount(0, valor.length()) >= minimo
                    && valor.getBytes(StandardCharsets.UTF_8).length <= 72);
        }
    }
}
