package cl.anatomix.service;

import cl.anatomix.dto.ContenidoAnatomicoDtos;
import java.util.UUID;
import cl.anatomix.service.impl.MedlinePlusService;

public interface ContenidoAnatomicoService {
    ContenidoAnatomicoDtos.Modelo modelo(UUID modeloId);
    ContenidoAnatomicoDtos.Detalle detalle(UUID estructuraId);
    ContenidoAnatomicoDtos.Detalle editar(UUID actor, UUID estructuraId, ContenidoAnatomicoDtos.Edicion entrada);
    MedlinePlusService.Busqueda buscarEnfermedades(UUID actor, String termino);
    ContenidoAnatomicoDtos.Sugerencia autocompletar(UUID actor, UUID estructuraId);
}
