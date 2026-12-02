package cl.anatomix.service.impl;

import cl.anatomix.dto.CatalogoAnatomiaOut;
import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.CatalogoAnatomiaService;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA de {@link CatalogoAnatomiaService} optimizada mediante consultas por lotes
 * ({@code IN}) en complejidad constante ({@code O(1)} consultas SQL).
 *
 * <p>Expone únicamente unidades en estado {@code DISPONIBLE} que dispongan de modelos en estado
 * {@code DISPONIBLE} o {@code EN_REVISION}, informando explícitamente la advertencia de revisión
 * técnica cuando corresponde.
 */
@Service
@Transactional(readOnly = true)
public class CatalogoAnatomiaServiceImpl implements CatalogoAnatomiaService {
    private static final List<String> ESTADOS_MODELO_UTILIZABLE = List.of(
            ModeloAnatomico.DISPONIBLE, ModeloAnatomico.EN_REVISION);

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

    /**
     * {@inheritDoc}
     *
     * <p>Resuelve unidades, modelos y estructuras en consultas por lotes ordenadas sin productos
     * cartesianos ni cargas perezosas N+1.
     */
    @Override
    public CatalogoAnatomiaOut catalogo(UUID actor) {
        boolean vigente = usuarios.findById(actor).filter(Usuario::estaActivo)
                .map(u -> u.getRoles().contains("DOCENTE")).orElse(false);
        if (!vigente) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Se requiere acceso docente vigente.");

        List<UnidadAnatomica> unidadesDisponibles = unidades.findByEstadoOrderByNombreAsc(UnidadAnatomica.DISPONIBLE);
        if (unidadesDisponibles.isEmpty()) {
            return new CatalogoAnatomiaOut(List.of());
        }

        List<UUID> unidadIds = unidadesDisponibles.stream().map(UnidadAnatomica::getId).toList();
        List<ModeloAnatomico> modelosUtilizables = modelos
                .findByUnidadIdInAndEstadoInOrderByVersionActivoDescIdAsc(unidadIds, ESTADOS_MODELO_UTILIZABLE);
        if (modelosUtilizables.isEmpty()) {
            return new CatalogoAnatomiaOut(List.of());
        }

        List<UUID> modeloIds = modelosUtilizables.stream().map(ModeloAnatomico::getId).toList();
        Map<UUID, List<CatalogoAnatomiaOut.Estructura>> estructurasPorModelo = new LinkedHashMap<>();
        for (EstructuraAnatomica e : estructuras.findByModeloIdInOrderByOrdenAscIdAsc(modeloIds)) {
            estructurasPorModelo.computeIfAbsent(e.getModeloId(), k -> new ArrayList<>())
                    .add(new CatalogoAnatomiaOut.Estructura(e.getId(), e.getMeshKey(), e.getNombre(), e.getOrden()));
        }

        Map<UUID, List<CatalogoAnatomiaOut.Modelo>> modelosPorUnidad = new LinkedHashMap<>();
        for (ModeloAnatomico m : modelosUtilizables) {
            modelosPorUnidad.computeIfAbsent(m.getUnidadId(), k -> new ArrayList<>())
                    .add(modelo(m, estructurasPorModelo.getOrDefault(m.getId(), List.of())));
        }

        List<CatalogoAnatomiaOut.Unidad> salida = unidadesDisponibles.stream()
                .map(u -> new CatalogoAnatomiaOut.Unidad(
                        u.getId(),
                        u.getNombre(),
                        u.getSlug(),
                        modelosPorUnidad.getOrDefault(u.getId(), List.of())))
                .filter(u -> !u.modelos().isEmpty())
                .toList();
        return new CatalogoAnatomiaOut(salida);
    }

    private CatalogoAnatomiaOut.Modelo modelo(ModeloAnatomico m, List<CatalogoAnatomiaOut.Estructura> listaEstructuras) {
        String revision = ModeloAnatomico.EN_REVISION.equals(m.getEstado())
                ? "Modelo en revisión técnica: la revisión anatómica y de licencia sigue pendiente." : "";
        return new CatalogoAnatomiaOut.Modelo(m.getId(), m.getVersionActivo(), m.getEstado(), revision,
                m.getAutor(), m.getLicencia(), listaEstructuras);
    }
}
