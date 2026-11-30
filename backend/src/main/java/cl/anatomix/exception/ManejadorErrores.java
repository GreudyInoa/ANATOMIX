package cl.anatomix.exception;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import java.net.URI;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Conserva las cabeceras MVC y limita la respuesta a mensajes públicos, sin valores rechazados. */
@RestControllerAdvice
public class ManejadorErrores extends ResponseEntityExceptionHandler {
    private static final Logger LOG = LoggerFactory.getLogger(ManejadorErrores.class);
    private record ErrorCampo(String field, String message) {}

    @Override
    protected ResponseEntity<Object> handleExceptionInternal(Exception ex, Object body, HttpHeaders headers,
            HttpStatusCode status, WebRequest request) {
        ProblemDetail problema = Problemas.crear(status);
        if (ex instanceof MethodArgumentNotValidException invalida) {
            problema.setProperty("fieldErrors", invalida.getBindingResult().getFieldErrors().stream()
                    .map(error -> new ErrorCampo(error.getField(), error.getDefaultMessage())).distinct().toList());
        } else if (ex instanceof HttpMessageNotReadableException) {
            problema.setProperty("fieldErrors", List.of(new ErrorCampo("cuerpo", "Envía únicamente los campos y tipos admitidos.")));
        } else if (ex.getClass() == ResponseStatusException.class && status.is4xxClientError()) {
            // Los servicios construyen estas excepciones con mensajes públicos y sin valores de entrada.
            String motivo = ((ResponseStatusException) ex).getReason();
            if (motivo != null) {
                problema.setDetail(motivo);
            }
        }
        problema.setInstance(URI.create(((ServletWebRequest) request).getRequest().getRequestURI()));
        var salida = new HttpHeaders();
        salida.putAll(headers);
        salida.setContentType(MediaType.APPLICATION_PROBLEM_JSON);
        return super.handleExceptionInternal(ex, problema, salida, status, request);
    }

    @ExceptionHandler(AuthenticationException.class)
    public ProblemDetail credencialesInvalidas() {
        return Problemas.crear(HttpStatus.UNAUTHORIZED, "CREDENCIALES_INVALIDAS", "Credenciales inválidas",
                "No se pudo iniciar sesión con las credenciales entregadas.");
    }

    @ExceptionHandler(MultipartException.class)
    public ProblemDetail multipartInvalido() {
        return Problemas.crear(HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler({DataIntegrityViolationException.class, ObjectOptimisticLockingFailureException.class})
    public ProblemDetail conflicto() {
        return Problemas.crear(HttpStatus.CONFLICT);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ProblemDetail parametroInvalido() {
        return Problemas.crear(HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(ServicioDocumentalNoDisponibleException.class)
    public ResponseEntity<ProblemDetail> servicioDocumentalNoDisponible(
            ServicioDocumentalNoDisponibleException ex, HttpServletRequest request) {
        ProblemDetail problema = Problemas.crear(
                HttpStatus.SERVICE_UNAVAILABLE,
                "SERVICIO_DOCUMENTAL_NO_DISPONIBLE",
                "Registro temporalmente no disponible",
                ex.getMessage());
        problema.setInstance(URI.create(request.getRequestURI()));
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .contentType(MediaType.APPLICATION_PROBLEM_JSON)
                .body(problema);
    }

    @ExceptionHandler(Exception.class)
    public ProblemDetail errorInesperado(Exception error, HttpServletRequest request) {
        ProblemDetail problema = Problemas.crear(HttpStatus.INTERNAL_SERVER_ERROR);
        problema.setInstance(URI.create(request.getRequestURI()));
        LOG.error("Error interno [{}] {}", problema.getProperties().get("traceId"), error.getClass().getName());
        return problema;
    }
}
