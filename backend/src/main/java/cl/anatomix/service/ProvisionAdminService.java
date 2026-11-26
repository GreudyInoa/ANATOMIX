package cl.anatomix.service;

import java.util.UUID;

/** Operación local y única que crea la cuenta administrativa inicial en una transacción. */
public interface ProvisionAdminService {
    UUID provisionar(String email, String password);
}
