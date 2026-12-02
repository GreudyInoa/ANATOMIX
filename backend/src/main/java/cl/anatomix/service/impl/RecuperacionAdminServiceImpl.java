package cl.anatomix.service.impl;

import java.time.Instant;
import java.util.UUID;
import cl.anatomix.dto.RegistroIn;
import cl.anatomix.entity.AuditoriaRecuperacionAdmin;
import cl.anatomix.entity.Usuario;
import cl.anatomix.exception.RecuperacionAdminException;
import cl.anatomix.repository.AuditoriaRecuperacionAdminRepository;
import cl.anatomix.repository.UsuarioRepository;
import cl.anatomix.service.RecuperacionAdminService;
import jakarta.validation.Validator;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Implementación JPA de {@link RecuperacionAdminService}.
 *
 * <p>Conserva UUID, roles y datos personales de la cuenta administrativa; adquiere bloqueo
 * pesimista sobre el usuario, valida la nueva contraseña reutilizando las restricciones de
 * {@link RegistroIn}, actualiza hash BCrypt y época de sesión, y guarda
 * {@link AuditoriaRecuperacionAdmin} en la misma transacción.
 */
@Service
@Transactional(readOnly = true)
public class RecuperacionAdminServiceImpl implements RecuperacionAdminService {
    private static final String ERROR_CUENTA = "No existe una cuenta ADMIN activa con ese correo.";

    private final UsuarioRepository usuarios;
    private final AuditoriaRecuperacionAdminRepository auditoria;
    private final PasswordEncoder encoder;
    private final Validator validator;

    public RecuperacionAdminServiceImpl(UsuarioRepository usuarios, AuditoriaRecuperacionAdminRepository auditoria,
            PasswordEncoder encoder, Validator validator) {
        this.usuarios = usuarios;
        this.auditoria = auditoria;
        this.encoder = encoder;
        this.validator = validator;
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public UUID recuperar(String email, String operador, String passwordNueva) {
        // Mismas reglas que el registro: se reutilizan las anotaciones de RegistroIn.password.
        if (!validator.validateValue(RegistroIn.class, "password", passwordNueva).isEmpty()) {
            throw new RecuperacionAdminException(RecuperacionAdminException.CLAVE_INVALIDA,
                    "La contraseña nueva no cumple las reglas de contraseña vigentes.");
        }
        if (operador == null || operador.isBlank()) {
            throw new RecuperacionAdminException(RecuperacionAdminException.CUENTA_NO_ELEGIBLE,
                    "No se pudo identificar al operador local.");
        }
        UUID id = java.util.Optional.ofNullable(RegistroIn.normalizarCorreo(email))
                .flatMap(usuarios::findByEmailNormalizado).map(Usuario::getId)
                .orElseThrow(() -> new RecuperacionAdminException(RecuperacionAdminException.CUENTA_NO_ELEGIBLE, ERROR_CUENTA));
        Usuario usuario = usuarios.bloquear(id).filter(Usuario::estaActivo)
                .filter(u -> u.getRoles().contains("ADMIN"))
                .orElseThrow(() -> new RecuperacionAdminException(RecuperacionAdminException.CUENTA_NO_ELEGIBLE, ERROR_CUENTA));
        usuario.recuperarAcceso(encoder.encode(passwordNueva));
        String actor = operador.strip();
        auditoria.save(new AuditoriaRecuperacionAdmin(usuario.getId(),
                actor.length() > 120 ? actor.substring(0, 120) : actor, Instant.now()));
        return usuario.getId();
    }
}
