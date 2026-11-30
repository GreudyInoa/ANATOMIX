package cl.anatomix.exception;

import java.net.URI;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;

/** Representación uniforme para los errores de Spring MVC y de los filtros de seguridad. */
public final class Problemas {
    private Problemas() {
    }

    public static ProblemDetail crear(HttpStatusCode status) {
        return switch (status.value()) {
            case 400 -> crear(status, "ENTRADA_INVALIDA", "Solicitud inválida", "Revisa los datos enviados.");
            case 401 -> crear(status, "AUTENTICACION_REQUERIDA", "Autenticación requerida",
                    "Se requiere una sesión válida.");
            case 403 -> crear(status, "ACCESO_DENEGADO", "Acceso denegado",
                    "No tienes permiso para realizar esta operación.");
            case 404 -> crear(status, "RECURSO_NO_ENCONTRADO", "Recurso no encontrado",
                    "El recurso solicitado no existe.");
            case 405 -> crear(status, "METODO_NO_PERMITIDO", "Método no permitido",
                    "La ruta no admite el método solicitado.");
            case 409 -> crear(status, "CONFLICTO", "Conflicto", "La operación entra en conflicto con el estado actual.");
            case 413 -> crear(status, "ARCHIVO_DEMASIADO_GRANDE", "Tamaño excesivo", "La petición supera el límite de tamaño.");
            case 415 -> crear(status, "FORMATO_NO_ADMITIDO", "Formato no admitido", "El formato enviado no está permitido.");
            case 429 -> crear(status, "DEMASIADOS_INTENTOS", "Demasiados intentos",
                    "Has realizado demasiados intentos. Espera unos minutos antes de volver a intentarlo.");
            case 503 -> crear(status, "SERVICIO_DOCUMENTAL_NO_DISPONIBLE", "Registro temporalmente no disponible",
                    "El registro técnico de exploración no está disponible temporalmente.");
            default -> status.is5xxServerError()
                    ? crear(status, "ERROR_INTERNO", "Error del servidor", "No se pudo completar la solicitud.")
                    : crear(status, "HTTP_" + status.value(), "Error en la solicitud", "No se pudo completar la solicitud.");
        };
    }

    public static ProblemDetail crear(HttpStatusCode status, String codigo, String titulo, String detalle) {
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
