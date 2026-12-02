package cl.anatomix.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.List;
import org.springframework.data.domain.Page;

@Schema(description = "Respuesta paginada estándar con resultados y metadatos de paginación")
public record PageDto<T>(
        @Schema(description = "Elementos de la página actual")
        List<T> items,
        @Schema(description = "Número de página basado en cero", example = "0")
        int page,
        @Schema(description = "Tamaño de página solicitado (entre 1 y 50)", example = "10")
        int size,
        @Schema(description = "Total de registros coincidentes", example = "24")
        long totalElements,
        @Schema(description = "Cantidad total de páginas disponibles", example = "3")
        int totalPages
) {
    public static <T> PageDto<T> de(Page<T> pagina) {
        return new PageDto<>(pagina.getContent(), pagina.getNumber(), pagina.getSize(),
                pagina.getTotalElements(), pagina.getTotalPages());
    }
}
