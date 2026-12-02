package cl.anatomix.service.impl;

import java.util.Optional;
import java.util.UUID;
import cl.anatomix.dto.CuentaAcceso;
import cl.anatomix.dto.RegistroIn;
import cl.anatomix.dto.PerfilIn;
import cl.anatomix.dto.PerfilOut;
import cl.anatomix.entity.PerfilEstudiante;
import cl.anatomix.entity.ProvisionAdminInicial;
import cl.anatomix.entity.Usuario;
import cl.anatomix.repository.PerfilEstudianteRepository;
import cl.anatomix.repository.ProvisionAdminRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.IdentidadService;
import cl.anatomix.service.ProvisionAdminService;
import jakarta.validation.Validator;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementación JPA de {@link IdentidadService} y {@link ProvisionAdminService}.
 *
 * <p>Crea la cuenta y su capacidad inicial en una única transacción con inserción condicional en
 * PostgreSQL ({@code insertarSiDisponible}) para garantizar unicidad de correo sin condiciones de
 * carrera, utiliza bloqueo pesimista ({@code bloquear}) en provisión administrativa, actualización
 * de perfil y cambio de contraseña, y codifica credenciales mediante {@link PasswordEncoder}.
 */
@Service
@Transactional(readOnly = true)
public class IdentidadServiceImpl implements IdentidadService, ProvisionAdminService {
    private final UsuarioRepository usuarios;
    private final PerfilEstudianteRepository estudiantes;
    private final ProvisionAdminRepository provisiones;
    private final PasswordEncoder encoder;
    private final Validator validator;

    public IdentidadServiceImpl(UsuarioRepository usuarios, PerfilEstudianteRepository estudiantes,
            ProvisionAdminRepository provisiones, PasswordEncoder encoder, Validator validator) {
        this.usuarios = usuarios;
        this.estudiantes = estudiantes;
        this.provisiones = provisiones;
        this.encoder = encoder;
        this.validator = validator;
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public UUID registrar(String nombre, String email, String password) {
        Usuario estudiante = crearCuenta(nombre, email, password);
        estudiante.concederRol("ESTUDIANTE");
        estudiantes.save(new PerfilEstudiante(estudiante.getId()));
        return estudiante.getId();
    }

    /**
     * {@inheritDoc}
     *
     * <p>Bloquea el registro único de {@link ProvisionAdminInicial} en PostgreSQL para garantizar
     * que la provisión inicial se complete una sola vez.
     */
    @Override
    @Transactional
    public UUID provisionar(String email, String password) {
        ProvisionAdminInicial provision = provisiones.bloquear();
        if (provision.completada() || usuarios.existeAdministrador()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La provisión administrativa ya está cerrada.");
        }
        Usuario admin = crearCuenta("Administración", email, password);
        admin.concederRol("ADMIN");
        provision.registrar(admin.getId());
        return admin.getId();
    }

    /** {@inheritDoc} */
    @Override
    public Optional<CuentaAcceso> buscarPorCorreo(String email) {
        return Optional.ofNullable(RegistroIn.normalizarCorreo(email))
                .flatMap(usuarios::findByEmailNormalizado).map(this::credencial);
    }

    /** {@inheritDoc} */
    @Override
    public Optional<CuentaAcceso> buscarPorId(UUID id) {
        return usuarios.findById(id).map(this::credencial);
    }

    /** {@inheritDoc} */
    @Override
    public PerfilOut consultarPerfil(UUID actor) {
        return perfil(usuarios.findById(actor).filter(Usuario::estaActivo).orElseThrow(this::cuentaAusente));
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public PerfilOut actualizarPerfil(UUID actor, PerfilIn datos) {
        if (!validator.validate(datos).isEmpty() || datos.nombre().indexOf(0) >= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Revisa los datos del perfil.");
        }
        Usuario usuario = usuarios.bloquear(actor).filter(Usuario::estaActivo).orElseThrow(this::cuentaAusente);
        usuarios.findByEmailNormalizado(datos.email()).filter(otra -> !otra.getId().equals(actor)).ifPresent(otra -> {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El correo ya está registrado o no está disponible.");
        });
        usuario.actualizarPerfil(datos.nombre(), datos.email());
        return perfil(usuario);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public void cambiarPassword(UUID actor, String passwordActual, String passwordNueva) {
        Usuario usuario = usuarios.bloquear(actor).filter(Usuario::estaActivo).orElseThrow(this::cuentaAusente);
        if (!encoder.matches(passwordActual, usuario.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La contraseña actual no es correcta.");
        }
        usuario.cambiarPassword(encoder.encode(passwordNueva));
    }

    private CuentaAcceso credencial(Usuario usuario) {
        return new CuentaAcceso(usuario.getId(), usuario.getNombre(), usuario.getPasswordHash(),
                usuario.estaActivo(), usuario.getRoles(), usuario.getEpocaSesion());
    }

    private PerfilOut perfil(Usuario usuario) {
        return new PerfilOut(usuario.getId(), usuario.getNombre(), usuario.getEmailNormalizado(), usuario.getRoles());
    }

    private ResponseStatusException cuentaAusente() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "La cuenta no existe.");
    }

    private Usuario crearCuenta(String nombre, String email, String password) {
        RegistroIn datos = new RegistroIn(nombre, email, password);
        if (!validator.validate(datos).isEmpty() || datos.nombre().indexOf(0) >= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Revisa los datos de la cuenta.");
        }

        UUID id = UUID.randomUUID();
        if (usuarios.insertarSiDisponible(id, datos.email(), datos.nombre(), encoder.encode(password)) == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No se pudo crear la cuenta con esos datos.");
        }
        return usuarios.findById(id).orElseThrow();
    }

}
