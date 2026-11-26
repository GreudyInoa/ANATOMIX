package cl.anatomix.dto;

import java.util.List;
import org.springframework.data.domain.Page;

public record PageDto<T>(List<T> items, int page, int size, long totalElements, int totalPages) {
    public static <T> PageDto<T> de(Page<T> pagina) {
        return new PageDto<>(pagina.getContent(), pagina.getNumber(), pagina.getSize(),
                pagina.getTotalElements(), pagina.getTotalPages());
    }
}
