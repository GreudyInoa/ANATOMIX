package cl.anatomix.exception;

public class ComprobacionesPendientesException extends RuntimeException {
    private final int comprobacionesPendientes;
    private final int primerIndicePendiente;

    public ComprobacionesPendientesException(int comprobacionesPendientes, int primerIndicePendiente) {
        super(comprobacionesPendientes == 1
                ? "Tienes 1 respuesta que todavía no has comprobado. Debes comprobarla antes de entregar la práctica."
                : "Tienes " + comprobacionesPendientes
                        + " respuestas que todavía no has comprobado. Debes comprobarlas antes de entregar la práctica.");
        this.comprobacionesPendientes = comprobacionesPendientes;
        this.primerIndicePendiente = primerIndicePendiente;
    }

    public int getComprobacionesPendientes() {
        return comprobacionesPendientes;
    }

    public int getPrimerIndicePendiente() {
        return primerIndicePendiente;
    }
}
