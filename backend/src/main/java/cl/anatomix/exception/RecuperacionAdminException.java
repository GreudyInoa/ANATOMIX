package cl.anatomix.exception;

/** Fallo controlado de la recuperación local. El código se usa como código de salida del proceso. */
public class RecuperacionAdminException extends RuntimeException {
    public static final int CLAVE_INVALIDA = 5;
    public static final int CUENTA_NO_ELEGIBLE = 6;

    private final int codigo;

    public RecuperacionAdminException(int codigo, String mensaje) {
        super(mensaje);
        this.codigo = codigo;
    }

    public int codigo() {
        return codigo;
    }
}
