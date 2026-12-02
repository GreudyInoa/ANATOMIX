package cl.anatomix.service.impl;

import cl.anatomix.dto.ApunteIn;
import cl.anatomix.dto.ApunteOut;
import cl.anatomix.dto.PageDto;
import cl.anatomix.entity.ApuntePersonal;
import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.ApuntePersonalRepository;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.ApuntePersonalService;
import cl.anatomix.validation.SanitizadorApunteHtml;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA de {@link ApuntePersonalService} para el módulo de apuntes personales.
 *
 * <p>Ejecuta las consultas en transacciones de solo lectura por defecto y abre transacciones de
 * lectura/escritura con {@code saveAndFlush} para capturar conflictos de bloqueo optimista
 * ({@link OptimisticLockingFailureException}). Sanitiza el HTML mediante
 * {@link SanitizadorApunteHtml} y resuelve nombres de estructuras por lotes con {@code findAllById}.
 */
@Service
@Transactional(readOnly = true)
public class ApuntePersonalServiceImpl implements ApuntePersonalService {
    /** Valor de filtro reservado para listar únicamente apuntes con categoría {@code null}. */
    public static final String FILTRO_SIN_CATEGORIA = "SIN_CATEGORIA";
    private static final Set<String> CATEGORIAS_PERMITIDAS = Set.of(
            "Ojo humano",
            "Corazón",
            "Oído",
            "Sistema respiratorio",
            "Sistema óseo",
            "Sistema nervioso",
            "Sistema digestivo",
            "Anatomía general");

    private final ApuntePersonalRepository apuntes;
    private final EstructuraAnatomicaRepository estructuras;
    private final UsuarioRepository usuarios;

    public ApuntePersonalServiceImpl(
            ApuntePersonalRepository apuntes,
            EstructuraAnatomicaRepository estructuras,
            UsuarioRepository usuarios) {
        this.apuntes = apuntes;
        this.estructuras = estructuras;
        this.usuarios = usuarios;
    }

    /**
     * {@inheritDoc}
     *
     * <p>Resuelve en lote los nombres de las estructuras anatómicas referenciadas en la página.
     */
    @Override
    public PageDto<ApunteOut> listar(UUID actor, String q, String categoria, boolean eliminados, Pageable pagina) {
        estudianteActivo(actor);
        String busqueda = limpiarBusqueda(q);
        Page<ApuntePersonal> resultado;
        if (eliminados) {
            resultado = apuntes.buscarEliminados(actor, busqueda, pagina);
        } else {
            String catLimpia = categoria == null ? "" : categoria.trim();
            boolean sinCat = FILTRO_SIN_CATEGORIA.equalsIgnoreCase(catLimpia);
            String catValor = sinCat ? "" : catLimpia;
            if (!catValor.isEmpty() && !CATEGORIAS_PERMITIDAS.contains(catValor)) {
                throw error(HttpStatus.BAD_REQUEST, "Categoría anatómica no reconocida.");
            }
            resultado = apuntes.buscarActivos(actor, busqueda, sinCat, catValor, pagina);
        }
        Map<UUID, String> nombresEstructuras = resolverEstructuras(resultado.getContent());
        return PageDto.de(resultado.map(a -> salida(a, nombresEstructuras)));
    }

    /** {@inheritDoc} */
    @Override
    public ApunteOut detalle(UUID actor, UUID apunteId) {
        estudianteActivo(actor);
        ApuntePersonal apunte = obtenerPropio(actor, apunteId, false);
        return salida(apunte, resolverEstructuras(List.of(apunte)));
    }

    /**
     * {@inheritDoc}
     *
     * <p>Se ejecuta en transacción de escritura y persiste inmediatamente mediante {@code saveAndFlush}.
     */
    @Override
    @Transactional
    public ApunteOut crear(UUID actor, ApunteIn entrada) {
        estudianteActivo(actor);
        String contenidoSeguro = validarYSanitizarContenido(entrada);
        String categoria = normalizarCategoria(entrada.categoriaAnatomica());
        UUID estructuraId = validarEstructura(entrada.estructuraId());
        ApuntePersonal nuevo = new ApuntePersonal(actor, entrada.titulo(), contenidoSeguro, categoria, estructuraId);
        ApuntePersonal guardado = apuntes.saveAndFlush(nuevo);
        return salida(guardado, resolverEstructuras(List.of(guardado)));
    }

    /**
     * {@inheritDoc}
     *
     * <p>Traduce {@link OptimisticLockingFailureException} a HTTP 409 dentro de la transacción de escritura.
     */
    @Override
    @Transactional
    public ApunteOut editar(UUID actor, UUID apunteId, ApunteIn entrada) {
        estudianteActivo(actor);
        String contenidoSeguro = validarYSanitizarContenido(entrada);
        ApuntePersonal apunte = obtenerPropio(actor, apunteId, false);
        verificarVersion(apunte, entrada.version(), true);
        String categoria = normalizarCategoria(entrada.categoriaAnatomica());
        UUID estructuraId = validarEstructura(entrada.estructuraId());
        apunte.editar(actor, entrada.titulo(), contenidoSeguro, categoria, estructuraId);
        try {
            ApuntePersonal guardado = apuntes.saveAndFlush(apunte);
            return salida(guardado, resolverEstructuras(List.of(guardado)));
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "El apunte cambió; actualiza la vista e inténtalo nuevamente.");
        }
    }

    /**
     * {@inheritDoc}
     *
     * <p>Registra la marca de eliminación lógica en transacción de escritura y traduce conflictos de versión a HTTP 409.
     */
    @Override
    @Transactional
    public void eliminar(UUID actor, UUID apunteId, Long version) {
        estudianteActivo(actor);
        ApuntePersonal apunte = obtenerPropio(actor, apunteId, false);
        verificarVersion(apunte, version, false);
        apunte.eliminar(actor);
        try {
            apuntes.saveAndFlush(apunte);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "El apunte cambió; actualiza la vista e inténtalo nuevamente.");
        }
    }

    /**
     * {@inheritDoc}
     *
     * <p>Limpia la marca de baja lógica en transacción de escritura y traduce conflictos de versión a HTTP 409.
     */
    @Override
    @Transactional
    public ApunteOut restaurar(UUID actor, UUID apunteId, Long version) {
        estudianteActivo(actor);
        ApuntePersonal apunte = obtenerPropio(actor, apunteId, true);
        if (!apunte.estaEliminado()) {
            throw error(HttpStatus.CONFLICT, "Este apunte ya se encuentra activo.");
        }
        verificarVersion(apunte, version, false);
        apunte.restaurar(actor);
        try {
            ApuntePersonal guardado = apuntes.saveAndFlush(apunte);
            return salida(guardado, resolverEstructuras(List.of(guardado)));
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "El apunte cambió; actualiza la vista e inténtalo nuevamente.");
        }
    }

    private ApuntePersonal obtenerPropio(UUID actor, UUID apunteId, boolean permitirEliminado) {
        ApuntePersonal apunte = apuntes.findById(apunteId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Apunte no encontrado."));
        if (!apunte.getEstudianteUsuarioId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para acceder a este apunte privado.");
        }
        if (!permitirEliminado && apunte.estaEliminado()) {
            throw error(HttpStatus.NOT_FOUND, "Apunte no encontrado.");
        }
        return apunte;
    }

    private void verificarVersion(ApuntePersonal apunte, Long version, boolean obligatoria) {
        if (version == null) {
            if (obligatoria) {
                throw error(HttpStatus.BAD_REQUEST, "Indica la versión actual del apunte para guardar los cambios.");
            }
            return;
        }
        if (apunte.getVersion() != version) {
            throw error(HttpStatus.CONFLICT, "El apunte cambió en otra sesión; recarga e inténtalo de nuevo.");
        }
    }

    private String validarYSanitizarContenido(ApunteIn entrada) {
        if (entrada.titulo() == null || entrada.titulo().isBlank() || entrada.titulo().indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, "Ingresa un título válido para el apunte.");
        }
        if (entrada.contenido() == null || entrada.contenido().indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, "Escribe el contenido del apunte.");
        }
        String sanitizado = SanitizadorApunteHtml.sanitizar(entrada.contenido());
        if (sanitizado.isBlank() || SanitizadorApunteHtml.extraerTextoVisible(sanitizado).isBlank()) {
            throw error(HttpStatus.BAD_REQUEST, "Escribe el contenido del apunte.");
        }
        if (sanitizado.length() > 16000) {
            throw error(HttpStatus.BAD_REQUEST, "El contenido excede el tamaño máximo permitido.");
        }
        return sanitizado;
    }

    private String normalizarCategoria(String categoria) {
        if (categoria == null || categoria.isBlank()) return null;
        String limpia = categoria.trim();
        if (limpia.indexOf('\0') >= 0 || !CATEGORIAS_PERMITIDAS.contains(limpia)) {
            throw error(HttpStatus.BAD_REQUEST, "Selecciona una categoría anatómica válida o déjala sin categoría.");
        }
        return limpia;
    }

    private UUID validarEstructura(UUID estructuraId) {
        if (estructuraId == null) return null;
        if (!estructuras.existsById(estructuraId)) {
            throw error(HttpStatus.BAD_REQUEST, "La estructura anatómica seleccionada no existe.");
        }
        return estructuraId;
    }

    private Map<UUID, String> resolverEstructuras(Collection<ApuntePersonal> lista) {
        Set<UUID> ids = lista.stream()
                .map(ApuntePersonal::getEstructuraId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        if (ids.isEmpty()) return Map.of();
        return estructuras.findAllById(ids).stream()
                .collect(Collectors.toMap(EstructuraAnatomica::getId, EstructuraAnatomica::getNombre));
    }

    private ApunteOut salida(ApuntePersonal a, Map<UUID, String> estructurasNombre) {
        return new ApunteOut(
                a.getId(),
                a.getTitulo(),
                a.getContenido(),
                a.getCategoriaAnatomica(),
                a.getEstructuraId(),
                a.getEstructuraId() != null ? estructurasNombre.get(a.getEstructuraId()) : null,
                a.getCreadoEn(),
                a.getActualizadoEn(),
                a.getEliminadoEn(),
                a.getVersion());
    }

    private void estudianteActivo(UUID actor) {
        Usuario u = usuarios.findById(actor).filter(Usuario::estaActivo)
                .orElseThrow(() -> error(HttpStatus.FORBIDDEN, "Tu cuenta no se encuentra activa."));
        if (!u.getRoles().contains("ESTUDIANTE")) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere una cuenta estudiantil vigente.");
        }
    }

    private String limpiarBusqueda(String q) {
        if (q == null || q.isBlank()) return "";
        String limpia = q.trim();
        if (limpia.length() > 160 || limpia.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, "Revisa el texto de búsqueda.");
        }
        return limpia;
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
