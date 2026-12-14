package cl.anatomix.dto;

public record CopiarPracticaIn(Boolean guardarEnBiblioteca) {
    public boolean conservarEnBiblioteca() {
        return Boolean.TRUE.equals(guardarEnBiblioteca);
    }
}
