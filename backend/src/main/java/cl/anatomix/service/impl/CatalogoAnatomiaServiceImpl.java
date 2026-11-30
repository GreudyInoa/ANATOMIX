package cl.anatomix.service.impl;

import cl.anatomix.dto.CatalogoAnatomiaOut;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.CatalogoAnatomiaService;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Solo expone unidades DISPONIBLES y modelos utilizables; el estado de revisión se informa tal cual. */
@Service
@Transactional(readOnly = true)
public class CatalogoAnatomiaServiceImpl implements CatalogoAnatomiaService {
    private final UsuarioRepository usuarios;
    private final UnidadAnatomicaRepository unidades;
    private final ModeloAnatomicoRepository modelos;
    private final EstructuraAnatomicaRepository estructuras;

    public CatalogoAnatomiaServiceImpl(UsuarioRepository usuarios, UnidadAnatomicaRepository unidades,
            ModeloAnatomicoRepository modelos, EstructuraAnatomicaRepository estructuras) {
        this.usuarios = usuarios;
        this.unidades = unidades;
        this.modelos = modelos;
        this.estructuras = estructuras;
    }

    @Override
    public CatalogoAnatomiaOut catalogo(UUID actor) {
        boolean vigente = usuarios.findById(actor).filter(Usuario::estaActivo)
                .map(u -> u.getRoles().contains("DOCENTE")).orElse(false);
        if (!vigente) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Se requiere acceso docente vigente.");
        List<CatalogoAnatomiaOut.Unidad> salida = unidades.findByEstadoOrderByNombreAsc(UnidadAnatomica.DISPONIBLE)
                .stream().map(u -> new CatalogoAnatomiaOut.Unidad(u.getId(), u.getNombre(), u.getSlug(),
                        modelos.findByUnidadIdOrderByVersionActivoDesc(u.getId()).stream()
                                .filter(ModeloAnatomico::estaUtilizable).map(this::modelo).toList()))
                .filter(u -> !u.modelos().isEmpty()).toList();
        return new CatalogoAnatomiaOut(salida);
    }

    private CatalogoAnatomiaOut.Modelo modelo(ModeloAnatomico m) {
        String revision = ModeloAnatomico.EN_REVISION.equals(m.getEstado())
                ? "Modelo en revisión técnica: la revisión anatómica y de licencia sigue pendiente." : "";
        return new CatalogoAnatomiaOut.Modelo(m.getId(), m.getVersionActivo(), m.getEstado(), revision,
                m.getAutor(), m.getLicencia(),
                estructuras.findByModeloIdOrderByOrdenAsc(m.getId()).stream()
                        .map(e -> new CatalogoAnatomiaOut.Estructura(e.getId(), e.getMeshKey(), e.getNombre(),
                                e.getOrden())).toList());
    }
}
