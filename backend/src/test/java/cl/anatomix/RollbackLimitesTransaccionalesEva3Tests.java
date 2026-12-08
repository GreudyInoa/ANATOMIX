package cl.anatomix;

import cl.anatomix.config.MaterialesCursoProperties;
import cl.anatomix.dto.ArchivoCursoMetaIn;
import cl.anatomix.dto.SesionOut;
import cl.anatomix.entity.EstadoSolicitud;
import cl.anatomix.repository.AuditoriaAdminRepository;
import cl.anatomix.repository.AuditoriaPapeleraCursoRepository;
import cl.anatomix.repository.PerfilEstudianteRepository;
import cl.anatomix.repository.RecursoCursoRepository;
import cl.anatomix.security.UsuarioDeAcceso;
import cl.anatomix.service.CursoService;
import cl.anatomix.service.IdentidadService;
import cl.anatomix.service.ProvisionAdminService;
import cl.anatomix.service.RecursoCursoService;
import cl.anatomix.service.SolicitudDocenteService;
import com.fasterxml.jackson.databind.JsonNode;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;

/**
 * Verifica los límites {@code @Transactional} propios de cada servicio sin abrir ninguna
 * transacción externa desde la prueba, inyectando fallos en el último paso persistente.
 */
class RollbackLimitesTransaccionalesEva3Tests extends PruebasHttp {
    private static final String ADMIN_EMAIL = correoNuevo();
    private static final String ADMIN_PASSWORD = UUID.randomUUID().toString();
    private static UUID adminId;

    @Autowired
    IdentidadService identidadService;

    @Autowired
    SolicitudDocenteService solicitudService;

    @Autowired
    CursoService cursoService;

    @Autowired
    RecursoCursoService recursoCursoService;

    @Autowired
    MaterialesCursoProperties materialesProperties;

    @MockitoSpyBean
    PerfilEstudianteRepository perfilEstudianteRepo;

    @MockitoSpyBean
    AuditoriaAdminRepository auditoriaAdminRepo;

    @MockitoSpyBean
    AuditoriaPapeleraCursoRepository auditoriaPapeleraRepo;

    @MockitoSpyBean
    RecursoCursoRepository recursoCursoRepo;

    @BeforeAll
    static void provisionarAdmin(@Autowired ProvisionAdminService provision) {
        adminId = provision.provisionar(ADMIN_EMAIL, ADMIN_PASSWORD);
    }

    @AfterEach
    void restaurarSpies() {
        reset(perfilEstudianteRepo, auditoriaAdminRepo, auditoriaPapeleraRepo, recursoCursoRepo);
    }

    @Test
    void rollbackRealEnLimitePropioDeRegistroAprobacionEliminacionYArchivoSinTransaccionExterna() throws Exception {
        // 1. IdentidadServiceImpl.registrar(): falla al guardar perfil_estudiante -> revierte usuario y usuario_rol.
        String emailFallo = correoNuevo();
        doThrow(new IllegalStateException("Fallo interno en perfil_estudiante"))
                .when(perfilEstudianteRepo).save(any());
        assertThatThrownBy(() -> identidadService.registrar("Rollback Interno", emailFallo, UUID.randomUUID().toString()))
                .isInstanceOf(IllegalStateException.class);
        reset(perfilEstudianteRepo);
        assertThat(sql.queryForObject("select count(*) from usuario where email_normalizado = ?",
                Integer.class, emailFallo)).isZero();

        // 2. SolicitudDocenteServiceImpl.decidir(): falla en auditoria_admin -> revierte solicitud, rol DOCENTE y perfil_docente.
        Cuenta postulante = registrar();
        UUID solicitudId = UUID.randomUUID();
        sql.update("""
                insert into solicitud_docente(id, solicitante_id, institucion, motivo, correo_institucional, estado, creado_en, version)
                values (?, ?, 'Liceo Real', 'Verificación de límite transaccional propio', ?, 'PENDIENTE', now(), 0)
                """, solicitudId, postulante.id(), correoNuevo());

        doThrow(new IllegalStateException("Fallo interno en auditoria_admin"))
                .when(auditoriaAdminRepo).save(any());
        assertThatThrownBy(() -> ejecutarComo(adminId, Set.of("ADMIN"),
                () -> solicitudService.decidir(adminId, solicitudId, EstadoSolicitud.APROBADA, "Aprobación fallida")))
                .isInstanceOf(IllegalStateException.class);
        reset(auditoriaAdminRepo);

        assertThat(sql.queryForObject("select estado from solicitud_docente where id = ?",
                String.class, solicitudId)).isEqualTo("PENDIENTE");
        assertThat(sql.queryForObject("select count(*) from usuario_rol where usuario_id = ? and rol = 'DOCENTE'",
                Integer.class, postulante.id())).isZero();
        assertThat(sql.queryForObject("select count(*) from perfil_docente where usuario_id = ?",
                Integer.class, postulante.id())).isZero();

        // 3. CursoServiceImpl.eliminar(): falla en auditoria_papelera_curso tras flush de curso e invitaciones -> revierte ambos.
        Cuenta docente = registrar();
        sql.update("insert into usuario_rol(usuario_id, rol) values (?, 'DOCENTE') on conflict do nothing", docente.id());
        autenticar(docente);
        JsonNode curso = docente.sesion().json(docente.sesion().post("/api/docente/cursos", Map.of(
                "nombre", "Curso Límite Real Transacción",
                "descripcion", "Prueba sin TransactionTemplate externo.",
                "duracionSemanas", 4,
                "seleccionesAnatomicas", List.of(),
                "version", 0)), 201);
        UUID cursoId = UUID.fromString(curso.required("id").asText());
        sql.update("update curso set version_regla_educativa = 1 where id = ?", cursoId);
        docente.sesion().json(docente.sesion().cambiar("PATCH", "/api/docente/cursos/" + cursoId + "/estado",
                Map.of("estado", "PUBLICADO", "version", 0)), 200);

        doThrow(new IllegalStateException("Fallo interno en auditoria_papelera_curso"))
                .when(auditoriaPapeleraRepo).save(any());
        assertThatThrownBy(() -> cursoService.eliminar(docente.id(), cursoId, 1L))
                .isInstanceOf(IllegalStateException.class);
        reset(auditoriaPapeleraRepo);

        assertThat(sql.queryForObject("select estado from curso where id = ?", String.class, cursoId))
                .isEqualTo("PUBLICADO");
        assertThat(sql.queryForObject("select count(*) from invitacion_curso where curso_id = ? and estado = 'ACTIVA'",
                Integer.class, cursoId)).isEqualTo(1);

        // 4. RecursoCursoServiceImpl.crearArchivo(): falla saveAndFlush -> revierte SQL y limpia archivo físico en disco.
        Path carpetaCurso = materialesProperties.raizNormalizada().resolve(cursoId.toString());
        long archivosAntes = contarArchivos(carpetaCurso);
        byte[] pdfValido = "%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF\n".getBytes(StandardCharsets.ISO_8859_1);
        MockMultipartFile archivo = new MockMultipartFile(
                "archivo", "material-limite.pdf", "application/pdf", pdfValido);

        doThrow(new IllegalStateException("Fallo interno en recurso_curso"))
                .when(recursoCursoRepo).saveAndFlush(any());
        assertThatThrownBy(() -> recursoCursoService.crearArchivo(
                docente.id(), cursoId,
                new ArchivoCursoMetaIn("Material que revierte", "Limpieza real en disco", null, null, 0L),
                archivo))
                .isInstanceOf(IllegalStateException.class);
        reset(recursoCursoRepo);

        assertThat(sql.queryForObject("select count(*) from recurso_educativo where curso_id = ? and titulo = ?",
                Integer.class, cursoId, "Material que revierte")).isZero();
        assertThat(contarArchivos(carpetaCurso)).isEqualTo(archivosAntes);
    }

    private long contarArchivos(Path carpeta) throws Exception {
        if (!Files.exists(carpeta)) {
            return 0L;
        }
        try (Stream<Path> flujo = Files.list(carpeta)) {
            return flujo.filter(Files::isRegularFile).count();
        }
    }

    private void ejecutarComo(UUID actorId, Set<String> roles, Runnable accion) {
        SecurityContext previo = SecurityContextHolder.getContext();
        try {
            SecurityContext ctx = SecurityContextHolder.createEmptyContext();
            ctx.setAuthentication(UsuarioDeAcceso.autenticacion(new SesionOut(actorId, "Admin Rollback", roles), 0L));
            SecurityContextHolder.setContext(ctx);
            accion.run();
        } finally {
            SecurityContextHolder.setContext(previo);
        }
    }
}
