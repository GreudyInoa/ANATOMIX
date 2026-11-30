package cl.anatomix.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Habilita la ejecución programada en servidor para la purga D18 independiente del navegador. */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "anatomix.papelera.scheduler-habilitado", havingValue = "true", matchIfMissing = true)
public class ProgramacionConfig {}
