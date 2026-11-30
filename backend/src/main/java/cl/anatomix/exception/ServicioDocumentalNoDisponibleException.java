package cl.anatomix.exception;

public class ServicioDocumentalNoDisponibleException extends RuntimeException {
    public ServicioDocumentalNoDisponibleException(String mensaje) {
        super(mensaje);
    }
}
