package cl.anatomix.dto;

/**
 * Opciones para crear una copia editable independiente a partir de una práctica vinculada.
 *
 * @param guardarEnBiblioteca indica si la copia generada también quedará disponible en Mi biblioteca.
 */
public record CopiarPracticaIn(Boolean guardarEnBiblioteca) {
    public boolean conservarEnBiblioteca() {
        return Boolean.TRUE.equals(guardarEnBiblioteca);
    }
}
