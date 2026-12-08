package cl.anatomix.service.impl;

import cl.anatomix.config.MaterialesCursoProperties;
import cl.anatomix.dto.ArchivoCursoMetaIn;
import cl.anatomix.dto.PageDto;
import cl.anatomix.dto.RecursoCursoOut;
import cl.anatomix.dto.VideoCursoIn;
import cl.anatomix.entity.Curso;
import cl.anatomix.entity.CursoModelo;
import cl.anatomix.entity.EstructuraAnatomica;
import cl.anatomix.entity.ModeloAnatomico;
import cl.anatomix.entity.RecursoCurso;
import cl.anatomix.entity.UnidadAnatomica;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.CursoRepository;
import cl.anatomix.repository.EstructuraAnatomicaRepository;
import cl.anatomix.repository.ModeloAnatomicoRepository;
import cl.anatomix.repository.RecursoCursoRepository;
import cl.anatomix.repository.UnidadAnatomicaRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.AlmacenamientoMaterialesService;
import cl.anatomix.service.RecursoCursoService;
import cl.anatomix.validation.ValidadorArchivoMaterial;
import cl.anatomix.validation.ValidadorYoutube;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.core.io.Resource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA de {@link RecursoCursoService} con almacenamiento privado en disco.
 *
 * <p>Verifica rol {@code DOCENTE} vigente y propiedad del curso, valida archivos mediante
 * {@link ValidadorArchivoMaterial} y enlaces mediante {@link ValidadorYoutube}, y sincroniza la
 * limpieza de disco con {@link TransactionSynchronizationManager}: borra archivos recién creados
 * si ocurre rollback y elimina archivos reemplazados o dados de baja únicamente tras el commit.
 */
@Service
@Transactional(readOnly = true)
public class RecursoCursoServiceImpl implements RecursoCursoService {
    private static final Set<String> SUBTIPOS_VALIDOS = Set.of(
            RecursoCurso.SUBTIPO_ARCHIVO, RecursoCurso.SUBTIPO_VIDEO_YOUTUBE);

    private final RecursoCursoRepository recursos;
    private final CursoRepository cursos;
    private final UsuarioRepository usuarios;
    private final ModeloAnatomicoRepository modelos;
    private final UnidadAnatomicaRepository unidades;
    private final EstructuraAnatomicaRepository estructuras;
    private final AlmacenamientoMaterialesService almacenamiento;
    private final MaterialesCursoProperties propiedades;
    private final PoliticaProteccionAcademicaCurso politicaProteccion;

    public RecursoCursoServiceImpl(
            RecursoCursoRepository recursos,
            CursoRepository cursos,
            UsuarioRepository usuarios,
            ModeloAnatomicoRepository modelos,
            UnidadAnatomicaRepository unidades,
            EstructuraAnatomicaRepository estructuras,
            AlmacenamientoMaterialesService almacenamiento,
            MaterialesCursoProperties propiedades,
            PoliticaProteccionAcademicaCurso politicaProteccion) {
        this.recursos = recursos;
        this.cursos = cursos;
        this.usuarios = usuarios;
        this.modelos = modelos;
        this.unidades = unidades;
        this.estructuras = estructuras;
        this.almacenamiento = almacenamiento;
        this.propiedades = propiedades;
        this.politicaProteccion = politicaProteccion;
    }

    /** {@inheritDoc} */
    @Override
    public PageDto<RecursoCursoOut> listar(UUID actor, UUID cursoId, String q, String subtipo, Pageable pagina) {
        docenteVigente(actor);
        cursoPropioActivo(actor, cursoId);
        String filtroSubtipo = subtipo == null ? "" : subtipo.trim();
        if (!filtroSubtipo.isEmpty() && !SUBTIPOS_VALIDOS.contains(filtroSubtipo)) {
            throw error(HttpStatus.BAD_REQUEST, "Tipo de recurso inválido.");
        }
        String texto = limpiarBusqueda(q);
        Page<RecursoCurso> resultado = recursos.buscarActivosPorCurso(cursoId, texto, filtroSubtipo, pagina);
        NombresAnatomia nombres = resolverNombres(resultado.getContent());
        return PageDto.de(resultado.map(r -> salida(r, nombres)));
    }

    /** {@inheritDoc} */
    @Override
    public RecursoCursoOut detalle(UUID actor, UUID cursoId, UUID recursoId) {
        docenteVigente(actor);
        cursoPropioActivo(actor, cursoId);
        RecursoCurso recurso = recursoActivoEnCurso(cursoId, recursoId);
        return salida(recurso, resolverNombres(List.of(recurso)));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public RecursoCursoOut crearVideo(UUID actor, UUID cursoId, VideoCursoIn entrada) {
        docenteVigente(actor);
        if (entrada.version() != 0) {
            throw error(HttpStatus.BAD_REQUEST, "La versión inicial debe ser cero.");
        }
        validarTextoSeguro(entrada.titulo(), entrada.descripcion());
        Curso curso = cursoPropioActivo(actor, cursoId);
        validarAnatomiaEnCurso(curso, entrada.modeloId(), entrada.estructuraId());
        ValidadorYoutube.ResultadoYoutube youtube = ValidadorYoutube.parsear(entrada.urlYoutube());

        RecursoCurso nuevo = RecursoCurso.crearVideoYoutube(
                actor, curso.getId(), entrada.titulo(), entrada.descripcion(),
                entrada.modeloId(), entrada.estructuraId(), youtube.urlNormalizada(), youtube.videoId());

        verificarDuplicadoTitulo(curso.getId(), nuevo.getTitulo(), nuevo.getId());
        verificarDuplicadoYoutube(curso.getId(), youtube.videoId(), nuevo.getId());

        RecursoCurso guardado = guardar(nuevo);
        return salida(guardado, resolverNombres(List.of(guardado)));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public RecursoCursoOut editarVideo(UUID actor, UUID cursoId, UUID recursoId, VideoCursoIn entrada) {
        docenteVigente(actor);
        validarTextoSeguro(entrada.titulo(), entrada.descripcion());
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        RecursoCurso recurso = recursoActivoEnCurso(curso.getId(), recursoId);
        if (!recurso.esVideoYoutube()) {
            throw error(HttpStatus.CONFLICT, "El recurso seleccionado no es un video de YouTube.");
        }
        verificarVersion(recurso, entrada.version());
        validarAnatomiaEnCurso(curso, entrada.modeloId(), entrada.estructuraId());
        ValidadorYoutube.ResultadoYoutube youtube = ValidadorYoutube.parsear(entrada.urlYoutube());
        if (!Objects.equals(recurso.getYoutubeVideoId(), youtube.videoId())) {
            politicaProteccion.validarEliminacionOSustitucionMaterial(curso, false);
        }
        if (!Objects.equals(recurso.getModeloId(), entrada.modeloId())
                || !Objects.equals(recurso.getEstructuraId(), entrada.estructuraId())) {
            politicaProteccion.validarCambioAsociacionMaterial(curso);
        }

        String tituloLimpio = entrada.titulo().trim();
        verificarDuplicadoTitulo(curso.getId(), tituloLimpio, recurso.getId());
        verificarDuplicadoYoutube(curso.getId(), youtube.videoId(), recurso.getId());

        recurso.actualizarVideoYoutube(actor, tituloLimpio, entrada.descripcion(),
                entrada.modeloId(), entrada.estructuraId(), youtube.urlNormalizada(), youtube.videoId());

        RecursoCurso guardado = guardar(recurso);
        return salida(guardado, resolverNombres(List.of(guardado)));
    }

    /**
     * {@inheritDoc}
     *
     * <p>Registra sincronización de rollback para eliminar el archivo en disco si falla la transacción.
     */
    @Override
    @Transactional
    public RecursoCursoOut crearArchivo(UUID actor, UUID cursoId, ArchivoCursoMetaIn datos, MultipartFile archivo) {
        docenteVigente(actor);
        if (datos.version() != 0) {
            throw error(HttpStatus.BAD_REQUEST, "La versión inicial debe ser cero.");
        }
        validarTextoSeguro(datos.titulo(), datos.descripcion());
        Curso curso = cursoPropioActivo(actor, cursoId);
        validarAnatomiaEnCurso(curso, datos.modeloId(), datos.estructuraId());
        ValidadorArchivoMaterial.ArchivoValidado validado = ValidadorArchivoMaterial.validar(archivo, propiedades);

        String tituloLimpio = datos.titulo().trim();
        verificarDuplicadoTitulo(curso.getId(), tituloLimpio, UUID.randomUUID());

        String claveNueva = almacenamiento.guardar(curso.getId(), validado.contenido());
        registrarLimpiezaSiRollback(claveNueva);
        try {
            RecursoCurso nuevo = RecursoCurso.crearArchivo(
                    actor, curso.getId(), tituloLimpio, datos.descripcion(),
                    datos.modeloId(), datos.estructuraId(), claveNueva,
                    validado.nombreOriginal(), validado.mimeCanonico(), validado.tamanoBytes(), validado.sha256());
            RecursoCurso guardado = guardar(nuevo);
            return salida(guardado, resolverNombres(List.of(guardado)));
        } catch (RuntimeException ex) {
            almacenamiento.eliminarSilencioso(claveNueva);
            throw ex;
        }
    }

    /**
     * {@inheritDoc}
     *
     * <p>Si se reemplaza el archivo, limpia el nuevo en caso de rollback y elimina el anterior solo tras el commit.
     */
    @Override
    @Transactional
    public RecursoCursoOut editarArchivo(UUID actor, UUID cursoId, UUID recursoId,
            ArchivoCursoMetaIn datos, MultipartFile archivo) {
        docenteVigente(actor);
        validarTextoSeguro(datos.titulo(), datos.descripcion());
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        RecursoCurso recurso = recursoActivoEnCurso(curso.getId(), recursoId);
        if (!recurso.esArchivo()) {
            throw error(HttpStatus.CONFLICT, "El recurso seleccionado no es un archivo.");
        }
        verificarVersion(recurso, datos.version());
        validarAnatomiaEnCurso(curso, datos.modeloId(), datos.estructuraId());

        String tituloLimpio = datos.titulo().trim();
        verificarDuplicadoTitulo(curso.getId(), tituloLimpio, recurso.getId());

        boolean reemplazaArchivo = archivo != null && !archivo.isEmpty();
        if (reemplazaArchivo) {
            politicaProteccion.validarEliminacionOSustitucionMaterial(curso, false);
        }
        if (!Objects.equals(recurso.getModeloId(), datos.modeloId())
                || !Objects.equals(recurso.getEstructuraId(), datos.estructuraId())) {
            politicaProteccion.validarCambioAsociacionMaterial(curso);
        }
        String claveAnterior = recurso.getRutaPrivada();
        String claveNueva = null;

        if (reemplazaArchivo) {
            ValidadorArchivoMaterial.ArchivoValidado validado = ValidadorArchivoMaterial.validar(archivo, propiedades);
            claveNueva = almacenamiento.guardar(curso.getId(), validado.contenido());
            registrarLimpiezaSiRollback(claveNueva);
            recurso.reemplazarArchivo(actor, claveNueva, validado.nombreOriginal(),
                    validado.mimeCanonico(), validado.tamanoBytes(), validado.sha256());
        }

        recurso.editarMetadatos(actor, tituloLimpio, datos.descripcion(), datos.modeloId(), datos.estructuraId());

        try {
            RecursoCurso guardado = guardar(recurso);
            if (reemplazaArchivo && claveAnterior != null && !claveAnterior.equals(claveNueva)) {
                registrarLimpiezaTrasCommit(claveAnterior);
            }
            return salida(guardado, resolverNombres(List.of(guardado)));
        } catch (RuntimeException ex) {
            if (claveNueva != null) {
                almacenamiento.eliminarSilencioso(claveNueva);
            }
            throw ex;
        }
    }

    /**
     * {@inheritDoc}
     *
     * <p>Difiere el borrado físico del archivo en disco al callback {@code afterCommit}.
     */
    @Override
    @Transactional
    public void eliminar(UUID actor, UUID cursoId, UUID recursoId, long version) {
        docenteVigente(actor);
        Curso curso = cursoPropioActivoBloqueado(actor, cursoId);
        politicaProteccion.validarEliminacionOSustitucionMaterial(curso, true);
        RecursoCurso recurso = recursoActivoEnCurso(curso.getId(), recursoId);
        verificarVersion(recurso, version);

        String claveExclusiva = recurso.esArchivo() && recurso.getCursoId() != null
                ? recurso.getRutaPrivada()
                : null;
        recurso.eliminar(actor);
        guardar(recurso);
        if (claveExclusiva != null) {
            registrarLimpiezaTrasCommit(claveExclusiva);
        }
    }

    /** {@inheritDoc} */
    @Override
    public DescargaMaterial descargarArchivo(UUID actor, UUID cursoId, UUID recursoId) {
        docenteVigente(actor);
        cursoPropioActivo(actor, cursoId);
        RecursoCurso recurso = recursoActivoEnCurso(cursoId, recursoId);
        if (!recurso.esArchivo() || recurso.getRutaPrivada() == null || recurso.getMimeType() == null) {
            throw error(HttpStatus.NOT_FOUND, "Archivo no disponible.");
        }
        Resource binario = almacenamiento.cargar(recurso.getRutaPrivada());
        long bytes = recurso.getTamanoBytes() != null ? recurso.getTamanoBytes() : 0L;
        String nombre = recurso.getNombreOriginal() != null ? recurso.getNombreOriginal() : "material";
        return new DescargaMaterial(binario, nombre, recurso.getMimeType(), bytes);
    }

    private void docenteVigente(UUID actor) {
        Usuario usuario = usuarios.findById(actor).filter(Usuario::estaActivo)
                .orElseThrow(() -> error(HttpStatus.UNAUTHORIZED, "La sesión no está vigente."));
        if (!usuario.getRoles().contains("DOCENTE")) {
            throw error(HttpStatus.FORBIDDEN, "Se requiere acceso docente vigente.");
        }
    }

    private Curso cursoPropioActivo(UUID actor, UUID cursoId) {
        Curso curso = cursos.findById(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (!curso.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para acceder a este curso.");
        }
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        }
        return curso;
    }

    private Curso cursoPropioActivoBloqueado(UUID actor, UUID cursoId) {
        Curso curso = cursos.bloquearPorId(cursoId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Curso no encontrado."));
        if (!curso.getDocenteId().equals(actor)) {
            throw error(HttpStatus.FORBIDDEN, "No tienes permiso para acceder a este curso.");
        }
        if (Curso.ELIMINADO.equals(curso.getEstado())) {
            throw error(HttpStatus.NOT_FOUND, "Curso no encontrado.");
        }
        return curso;
    }

    private RecursoCurso recursoActivoEnCurso(UUID cursoId, UUID recursoId) {
        return recursos.findByIdAndCursoIdAndEstadoNot(recursoId, cursoId, RecursoCurso.ESTADO_ELIMINADA)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Recurso no encontrado."));
    }

    private void validarAnatomiaEnCurso(Curso curso, UUID modeloId, UUID estructuraId) {
        if (modeloId == null) {
            if (estructuraId != null) {
                throw error(HttpStatus.BAD_REQUEST, "Para asociar una estructura debes seleccionar su modelo anatómico.");
            }
            return;
        }
        CursoModelo seleccion = curso.getModelos().stream()
                .filter(cm -> cm.getModeloId().equals(modeloId))
                .findFirst()
                .orElseThrow(() -> error(HttpStatus.BAD_REQUEST,
                        "El modelo anatómico seleccionado no forma parte de este curso."));
        if (estructuraId != null) {
            boolean pertenece = seleccion.getEstructuras().stream()
                    .anyMatch(e -> e.getId().equals(estructuraId));
            if (!pertenece) {
                throw error(HttpStatus.BAD_REQUEST,
                        "La estructura anatómica indicada no está seleccionada en este curso.");
            }
        }
    }

    private void verificarVersion(RecursoCurso recurso, long version) {
        if (recurso.getVersion() != version) {
            throw error(HttpStatus.CONFLICT, "El recurso cambió; actualiza la lista e inténtalo de nuevo.");
        }
    }

    private void verificarDuplicadoTitulo(UUID cursoId, String titulo, UUID idExcluido) {
        if (recursos.existsByCursoIdAndTituloIgnoreCaseAndEstadoNotAndIdNot(
                cursoId, titulo.trim(), RecursoCurso.ESTADO_ELIMINADA, idExcluido)) {
            throw error(HttpStatus.CONFLICT, "Ya existe un recurso con ese título en este curso.");
        }
    }

    private void verificarDuplicadoYoutube(UUID cursoId, String videoId, UUID idExcluido) {
        if (recursos.existsByCursoIdAndYoutubeVideoIdAndEstadoNotAndIdNot(
                cursoId, videoId, RecursoCurso.ESTADO_ELIMINADA, idExcluido)) {
            throw error(HttpStatus.CONFLICT, "Este video de YouTube ya está agregado en el curso.");
        }
    }

    private RecursoCurso guardar(RecursoCurso recurso) {
        try {
            return recursos.saveAndFlush(recurso);
        } catch (OptimisticLockingFailureException ex) {
            throw error(HttpStatus.CONFLICT, "El recurso cambió; actualiza la lista e inténtalo de nuevo.");
        } catch (DataIntegrityViolationException ex) {
            throw error(HttpStatus.CONFLICT, "Ya existe un recurso con ese título en este curso.");
        }
    }

    private void validarTextoSeguro(String titulo, String descripcion) {
        if (titulo == null || titulo.isBlank() || titulo.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, "Ingresa un título válido.");
        }
        if (descripcion != null && descripcion.indexOf('\0') >= 0) {
            throw error(HttpStatus.BAD_REQUEST, "La descripción contiene caracteres no permitidos.");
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

    private void registrarLimpiezaSiRollback(String clave) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) return;
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != STATUS_COMMITTED) {
                    almacenamiento.eliminarSilencioso(clave);
                }
            }
        });
    }

    private void registrarLimpiezaTrasCommit(String clave) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            almacenamiento.eliminarSilencioso(clave);
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                almacenamiento.eliminarSilencioso(clave);
            }
        });
    }

    private record NombresAnatomia(Map<UUID, String> modelosPorId, Map<UUID, String> estructurasPorId) {}

    private NombresAnatomia resolverNombres(Collection<RecursoCurso> lista) {
        if (lista.isEmpty()) {
            return new NombresAnatomia(Map.of(), Map.of());
        }
        Set<UUID> modeloIds = lista.stream().map(RecursoCurso::getModeloId).filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Set<UUID> estructuraIds = lista.stream().map(RecursoCurso::getEstructuraId).filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<UUID, String> modelosNombre = new HashMap<>();
        if (!modeloIds.isEmpty()) {
            List<ModeloAnatomico> encontrados = modelos.findAllById(modeloIds);
            Set<UUID> unidadIds = encontrados.stream().map(ModeloAnatomico::getUnidadId).collect(Collectors.toSet());
            Map<UUID, UnidadAnatomica> unidadesMap = unidadIds.isEmpty()
                    ? Map.of()
                    : unidades.findAllById(unidadIds).stream()
                            .collect(Collectors.toMap(UnidadAnatomica::getId, Function.identity()));
            for (ModeloAnatomico m : encontrados) {
                UnidadAnatomica u = unidadesMap.get(m.getUnidadId());
                if (u != null) {
                    modelosNombre.put(m.getId(), u.getNombre());
                }
            }
        }

        Map<UUID, String> estructurasNombre = estructuraIds.isEmpty()
                ? Map.of()
                : estructuras.findAllById(estructuraIds).stream()
                        .collect(Collectors.toMap(EstructuraAnatomica::getId, EstructuraAnatomica::getNombre));

        return new NombresAnatomia(modelosNombre, estructurasNombre);
    }

    private RecursoCursoOut salida(RecursoCurso r, NombresAnatomia nombres) {
        return new RecursoCursoOut(
                r.getId(),
                r.getCursoId(),
                r.getSubtipo(),
                r.getTitulo(),
                r.getDescripcion(),
                r.getEstado(),
                r.getVersion(),
                r.getModeloId(),
                r.getModeloId() != null ? nombres.modelosPorId().get(r.getModeloId()) : null,
                r.getEstructuraId(),
                r.getEstructuraId() != null ? nombres.estructurasPorId().get(r.getEstructuraId()) : null,
                r.getUrlExterna(),
                r.getYoutubeVideoId(),
                r.getNombreOriginal(),
                r.getMimeType(),
                r.getTamanoBytes(),
                r.getCreadoEn(),
                r.getActualizadoEn());
    }

    private ResponseStatusException error(HttpStatus status, String mensaje) {
        return new ResponseStatusException(status, mensaje);
    }
}
