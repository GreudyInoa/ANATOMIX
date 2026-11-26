package cl.anatomix.repository;

import cl.anatomix.entity.ProvisionAdminInicial;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

public interface ProvisionAdminRepository extends Repository<ProvisionAdminInicial, Integer> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from ProvisionAdminInicial p where p.id = 1")
    ProvisionAdminInicial bloquear();
}
