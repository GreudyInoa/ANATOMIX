package cl.anatomix.repository;

import cl.anatomix.entity.EnfermedadAnatomica;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface EnfermedadAnatomicaRepository extends JpaRepository<EnfermedadAnatomica, String> {
    Optional<EnfermedadAnatomica> findByMedlineplusId(String medlineplusId);
}
