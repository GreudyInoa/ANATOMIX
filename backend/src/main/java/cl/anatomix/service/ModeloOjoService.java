package cl.anatomix.service;

import java.io.IOException;
import org.springframework.core.io.Resource;

/** Acceso a los dos recursos autorizados del candidato ocular. */
public interface ModeloOjoService {
    Resource manifest() throws IOException;
    Resource archivo() throws IOException;
}
