package cl.anatomix.exception;

import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** Conserva el estado y las cabeceras de MVC y limita el detalle enviado al cliente. */
@RestControllerAdvice
public class ManejadorErrores extends ResponseEntityExceptionHandler {

    private static final Logger LOG = LoggerFactory.getLogger(ManejadorErrores.class);

    @Override
    protected ResponseEntity<Object> createResponseEntity(Object body, HttpHeaders headers,
            HttpStatusCode status, WebRequest request) {
        return new ResponseEntity<>(crearProblema(status), headers, status);
    }

    @ExceptionHandler(Exception.class)
    public ProblemDetail errorInesperado(Exception error) {
        ProblemDetail problema = crearProblema(HttpStatus.INTERNAL_SERVER_ERROR);
        LOG.error("Error interno [{}] {}", problema.getProperties().get("traceId"), error.getClass().getName());
        return problema;
    }

    private ProblemDetail crearProblema(HttpStatusCode status) {
        String codigo;
        String titulo;
        String detalle;
        switch (status.value()) {
            case 404 -> {
                codigo = "RECURSO_NO_ENCONTRADO";
                titulo = "Recurso no encontrado";
                detalle = "La ruta solicitada no existe.";
            }
            case 405 -> {
                codigo = "METODO_NO_PERMITIDO";
                titulo = "Método no permitido";
                detalle = "La ruta no admite el método solicitado.";
            }
            default -> {
                boolean interno = status.is5xxServerError();
                codigo = interno ? "ERROR_INTERNO" : "HTTP_" + status.value();
                titulo = interno ? "Error del servidor" : "Error en la solicitud";
                detalle = "No se pudo completar la solicitud.";
            }
        }

        ProblemDetail problema = ProblemDetail.forStatusAndDetail(status, detalle);
        problema.setTitle(titulo);
        problema.setType(URI.create("urn:anatomix:error:" + codigo));
        problema.setProperty("code", codigo);
        problema.setProperty("traceId", UUID.randomUUID().toString());
        if (status.value() == 400) {
            problema.setProperty("fieldErrors", List.of());
        }
        return problema;
    }
}
