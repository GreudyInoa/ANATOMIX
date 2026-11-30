export type EnfermedadOcular = {
  id: string
  nombre: string
  subtitulo: string
  resumen: string
  estructurasRelacionadas: string[]
  queEs: string
  sintomas: string
  causasFrecuentes: string
  atencionYCuidado: string
}

export type InfoEstructura = {
  nombre: string
  capa: 'anterior' | 'media' | 'posterior' | 'interna'
  descripcion: string
  funcion: string
  datosClave: string[]
  informacionAmpliada: string
  relacionAnatomica: string
  enfermedadesIds: string[]
}

export const enfermedadesOculares: Record<string, EnfermedadOcular> = {
  iritis: {
    id: 'iritis',
    nombre: 'Iritis',
    subtitulo: 'Inflamación del iris',
    resumen: 'La iritis es la inflamación del anillo coloreado del ojo que rodea la pupila.',
    estructurasRelacionadas: ['Iris', 'Pupila', 'Humor acuoso'],
    queEs: 'Inflamación localizada en el iris, la parte anterior de la úvea encargada de regular la entrada de luz.',
    sintomas: 'Enrojecimiento alrededor de la córnea, sensibilidad intensa a la luz, dolor ocular o visión borrosa.',
    causasFrecuentes: 'Traumatismos oculares, infecciones o procesos inflamatorios autoinmunes.',
    atencionYCuidado: 'Requiere evaluación oftalmológica oportuna. Evita frotarte el ojo o usar colirios sin indicación médica.',
  },
  conjuntivitis: {
    id: 'conjuntivitis',
    nombre: 'Conjuntivitis',
    subtitulo: 'Inflamación de la conjuntiva',
    resumen: 'La conjuntivitis inflama la membrana que recubre la parte blanca del ojo y el interior de los párpados.',
    estructurasRelacionadas: ['Esclerótica', 'Córnea', 'Limbo'],
    queEs: 'Inflamación de la conjuntiva que puede afectar uno o ambos ojos.',
    sintomas: 'Enrojecimiento, lagrimeo, picazón o secreción. La intensidad varía según la causa.',
    causasFrecuentes: 'Virus, bacterias, alergias o sustancias irritantes.',
    atencionYCuidado: 'La atención depende de la causa. Evita compartir toallas y consulta ante dolor intenso o cambios en la visión.',
  },
  cataratas: {
    id: 'cataratas',
    nombre: 'Cataratas',
    subtitulo: 'Opacidad del cristalino',
    resumen: 'Las cataratas producen pérdida progresiva de transparencia en el cristalino, dificultando el enfoque nítido.',
    estructurasRelacionadas: ['Cristalino', 'Pupila'],
    queEs: 'Opacidad parcial o total del lente natural del ojo, que reduce la nitidez de la imagen sobre la retina.',
    sintomas: 'Visión nublada o apagada, deslumbramiento con luces intensas y menor intensidad de los colores.',
    causasFrecuentes: 'Cambios naturales asociados a la edad, exposición prolongada a radiación UV o golpes oculares.',
    atencionYCuidado: 'Proteger la vista con lentes con filtro UV y acudir a controles oftalmológicos periódicos.',
  },
  glaucoma: {
    id: 'glaucoma',
    nombre: 'Glaucoma',
    subtitulo: 'Afección del nervio óptico',
    resumen: 'El glaucoma daña de forma progresiva el nervio óptico, con frecuencia asociado a presión intraocular elevada.',
    estructurasRelacionadas: ['Nervio óptico', 'Humor acuoso', 'Disco óptico', 'Cuerpo ciliar'],
    queEs: 'Conjunto de afecciones que lesionan las fibras del nervio óptico encargadas de llevar señales al cerebro.',
    sintomas: 'Suele avanzar sin molestias al inicio y comprometer gradualmente la visión periférica.',
    causasFrecuentes: 'Drenaje insuficiente del humor acuoso, aumento de presión ocular y factores hereditarios.',
    atencionYCuidado: 'Controles visuales preventivos con medición de presión ocular y fondo de ojo.',
  },
  uveitis: {
    id: 'uveitis',
    nombre: 'Uveítis',
    subtitulo: 'Inflamación de la úvea',
    resumen: 'La uveítis inflama la capa media vascular del ojo, formada por el iris, el cuerpo ciliar y la coroides.',
    estructurasRelacionadas: ['Coroides', 'Iris', 'Cuerpo ciliar', 'Retina'],
    queEs: 'Inflamación intraocular que puede comprometer distintas zonas de la úvea y tejidos vecinos.',
    sintomas: 'Ojo rojo, molestia ocular, fotofobia, manchas flotantes y disminución de agudeza visual.',
    causasFrecuentes: 'Procesos inflamatorios sistémicos, infecciones o lesiones oculares.',
    atencionYCuidado: 'Consultar oportunamente con un especialista y no automedicarse con gotas oculares.',
  },
}

export const educacion: Record<string, InfoEstructura> = {
  cornea: {
    nombre: 'Córnea',
    capa: 'anterior',
    descripcion: 'Cúpula transparente situada en la parte más anterior del ojo, delante del iris y la pupila.',
    funcion: 'Protege la zona frontal del ojo y realiza la mayor parte de la refracción (desviación) de la luz que entra.',
    datosClave: [
      'No contiene vasos sanguíneos, lo que permite mantener su transparencia.',
      'Se nutre a través de la película lagrimal y del humor acuoso.',
      'Posee numerosas terminaciones nerviosas que activan el reflejo del parpadeo.',
    ],
    informacionAmpliada: 'La córnea actúa como la primera lente del sistema óptico del ojo, dirigiendo los rayos luminosos hacia la pupila y el cristalino.',
    relacionAnatomica: 'Se continúa hacia la periferia con la esclerótica en el limbo.',
    enfermedadesIds: ['conjuntivitis', 'iritis'],
  },
  iris: {
    nombre: 'Iris',
    capa: 'anterior',
    descripcion: 'Parte coloreada del ojo que regula la entrada de luz.',
    funcion: 'El iris regula la luz que entra al ojo. Con mucha luz, la pupila se hace más pequeña; con poca luz, se dilata. Así ayuda a adaptar la visión.',
    datosClave: [
      'Contiene músculos circulares y radiales que ajustan automáticamente el tamaño de la pupila.',
      'La cantidad y distribución de melanina influye en el color del iris.',
      'Forma parte de la úvea junto con el cuerpo ciliar y la coroides.',
    ],
    informacionAmpliada: 'El iris funciona como el diafragma de una cámara fotográfica, protegiendo la retina del exceso de luz y favoreciendo la visión en penumbra.',
    relacionAnatomica: 'Rodea la pupila y se ubica entre la córnea y el cristalino.',
    enfermedadesIds: ['iritis', 'conjuntivitis', 'cataratas', 'glaucoma', 'uveitis'],
  },
  pupila: {
    nombre: 'Pupila',
    capa: 'anterior',
    descripcion: 'Abertura circular central del iris por donde ingresa la luz.',
    funcion: 'Permite el paso controlado de los rayos de luz hacia el cristalino y la retina.',
    datosClave: [
      'Se observa oscura porque la mayor parte de la luz que entra es absorbida dentro del ojo.',
      'Su diámetro cambia automáticamente según la iluminación ambiental.',
      'No es una pieza sólida del modelo 3D, sino el espacio delimitado por el iris.',
    ],
    informacionAmpliada: 'La pupila es una abertura dinámica controlada por el sistema nervioso autónomo a través de los músculos del iris.',
    relacionAnatomica: 'Delimitada por el iris, directamente delante del cristalino.',
    enfermedadesIds: ['iritis', 'cataratas'],
  },
  cristalino: {
    nombre: 'Cristalino',
    capa: 'anterior',
    descripcion: 'Lente transparente y flexible ubicada detrás del iris y la pupila.',
    funcion: 'Ajusta su curvatura (acomodación) para enfocar con nitidez objetos cercanos y lejanos sobre la retina.',
    datosClave: [
      'Carece de vasos sanguíneos para conservar su transparencia.',
      'Al mirar objetos cercanos se curva más; al mirar lejos se aplana.',
      'Se mantiene suspendido mediante los ligamentos suspensorios.',
    ],
    informacionAmpliada: 'Aporta el ajuste fino del enfoque ocular trabajando junto con el cuerpo ciliar y los ligamentos suspensorios.',
    relacionAnatomica: 'Detrás del iris y delante del humor vítreo.',
    enfermedadesIds: ['cataratas', 'glaucoma'],
  },
  retina: {
    nombre: 'Retina',
    capa: 'posterior',
    descripcion: 'Capa nerviosa delgada y sensible a la luz en el interior posterior del ojo.',
    funcion: 'Capta la luz enfocada y la transforma en señales eléctricas que viajan al cerebro.',
    datosClave: [
      'Contiene bastones (luz tenue) y conos (color y detalle fino).',
      'La imagen se proyecta invertida sobre la retina y el cerebro la interpreta correctamente.',
      'Incluye la mácula, la fóvea y el disco óptico.',
    ],
    informacionAmpliada: 'Es una prolongación especializada del sistema nervioso central encargada de iniciar el procesamiento visual.',
    relacionAnatomica: 'Tapiza internamente la coroides en contacto con el humor vítreo.',
    enfermedadesIds: ['uveitis', 'glaucoma'],
  },
  nervio_optico: {
    nombre: 'Nervio óptico',
    capa: 'posterior',
    descripcion: 'Haz compacto de fibras nerviosas que emerge desde la parte posterior del ojo.',
    funcion: 'Transmite los impulsos nerviosos desde la retina hasta la corteza visual del cerebro.',
    datosClave: [
      'Reúne los axones de las células ganglionares de toda la retina.',
      'Sale del globo ocular a través del disco óptico.',
      'Conecta ambos ojos con las áreas visuales del encéfalo.',
    ],
    informacionAmpliada: 'Su integridad es esencial para conservar la agudeza y la amplitud del campo visual.',
    relacionAnatomica: 'Se origina en el disco óptico y se dirige hacia la cavidad craneal.',
    enfermedadesIds: ['glaucoma'],
  },
  esclerotica: {
    nombre: 'Esclerótica',
    capa: 'media',
    descripcion: 'Capa externa fibrosa y resistente, conocida como la parte blanca del ojo.',
    funcion: 'Protege las estructuras internas, da forma al globo ocular y sirve de inserción a los músculos oculares.',
    datosClave: [
      'Cubre la mayor parte de la superficie externa del ojo.',
      'Está compuesta por fibras densas de colágeno.',
      'Se une a la córnea en la zona del limbo.',
    ],
    informacionAmpliada: 'Constituye el armazón protector externo del globo ocular frente a tensiones mecánicas.',
    relacionAnatomica: 'Envuelve a la coroides y se continúa adelante con la córnea.',
    enfermedadesIds: ['conjuntivitis', 'uveitis'],
  },
  coroides: {
    nombre: 'Coroides',
    capa: 'media',
    descripcion: 'Capa intermedia pigmentada y vascularizada entre la esclerótica y la retina.',
    funcion: 'Nutre las capas externas de la retina y absorbe la luz dispersa para evitar reflejos internos.',
    datosClave: [
      'Forma la porción posterior de la úvea.',
      'Su pigmento oscuro actúa como una cámara fotográfica para mejorar el contraste.',
      'Posee abundante irrigación sanguínea.',
    ],
    informacionAmpliada: 'Cumple una doble función nutricional y óptica para el funcionamiento saludable de los fotorreceptores.',
    relacionAnatomica: 'Entre la esclerótica y la retina, en continuidad con el cuerpo ciliar.',
    enfermedadesIds: ['uveitis'],
  },
  humor_vitreo: {
    nombre: 'Humor vítreo',
    capa: 'interna',
    descripcion: 'Sustancia gelatinosa transparente que ocupa la cavidad posterior del ojo.',
    funcion: 'Mantiene la forma esférica del ojo y sostiene suavemente la retina contra la pared posterior.',
    datosClave: [
      'Compuesto mayoritariamente por agua y finas fibras de colágeno.',
      'Deja pasar la luz directamente desde el cristalino hasta la retina.',
      'Ocupa la mayor parte del volumen interno ocular.',
    ],
    informacionAmpliada: 'Actúa como medio óptico transparente y soporte interno estable del globo ocular.',
    relacionAnatomica: 'Entre el cristalino por delante y la retina por detrás.',
    enfermedadesIds: ['uveitis'],
  },
  humor_acuoso: {
    nombre: 'Humor acuoso',
    capa: 'anterior',
    descripcion: 'Líquido claro que circula entre la córnea y el cristalino.',
    funcion: 'Nutre la córnea y el cristalino y mantiene la presión intraocular adecuada.',
    datosClave: [
      'Se produce de forma continua en los procesos ciliares.',
      'El equilibrio entre su producción y drenaje regula la presión ocular.',
      'Mantiene la curvatura frontal del ojo.',
    ],
    informacionAmpliada: 'Fluye desde la cámara posterior a través de la pupila hacia la cámara anterior.',
    relacionAnatomica: 'Baña el cristalino, el iris y la cara interna de la córnea.',
    enfermedadesIds: ['glaucoma', 'iritis'],
  },
  cuerpo_ciliar: {
    nombre: 'Cuerpo ciliar',
    capa: 'media',
    descripcion: 'Anillo muscular y vascular ubicado detrás del borde externo del iris.',
    funcion: 'Controla el enfoque del cristalino y participa en la producción de humor acuoso.',
    datosClave: [
      'Forma parte de la úvea.',
      'Su músculo ciliar modifica la tensión de los ligamentos suspensorios.',
      'Sostiene a los procesos ciliares.',
    ],
    informacionAmpliada: 'Es fundamental para enfocar textos cercanos mediante la acomodación del cristalino.',
    relacionAnatomica: 'Entre el iris por delante y la coroides por detrás.',
    enfermedadesIds: ['uveitis', 'glaucoma'],
  },
  procesos_ciliares: {
    nombre: 'Procesos ciliares',
    capa: 'media',
    descripcion: 'Pliegues vasculares en la cara interna del cuerpo ciliar.',
    funcion: 'Producen y secretan continuamente el humor acuoso hacia la cámara posterior.',
    datosClave: [
      'Su superficie plegada aumenta el área de secreción de líquido.',
      'Renuevan constantemente el humor acuoso.',
      'Sirven de anclaje para fibras zonulares.',
    ],
    informacionAmpliada: 'Aseguran la nutrición constante de tejidos avasculares como la córnea y el cristalino.',
    relacionAnatomica: 'Integrados en el cuerpo ciliar, cerca del borde del cristalino.',
    enfermedadesIds: ['glaucoma', 'uveitis'],
  },
  ligamentos_suspensorios: {
    nombre: 'Ligamentos suspensorios',
    capa: 'anterior',
    descripcion: 'Fibras elásticas finas que rodean y sostienen el cristalino.',
    funcion: 'Transmiten la tensión del cuerpo ciliar para cambiar la forma del cristalino al enfocar.',
    datosClave: [
      'Mantienen centrado el cristalino detrás de la pupila.',
      'Al tensarse aplanan el cristalino; al relajarse permiten que se curve.',
    ],
    informacionAmpliada: 'Trabajan en coordinación directa con el músculo ciliar durante los cambios rápidos de enfoque.',
    relacionAnatomica: 'Unen el cuerpo ciliar con la cápsula del cristalino.',
    enfermedadesIds: ['cataratas'],
  },
  disco_optico: {
    nombre: 'Disco óptico',
    capa: 'posterior',
    descripcion: 'Zona de la retina por donde salen las fibras del nervio óptico.',
    funcion: 'Reúne las señales visuales para canalizarlas fuera del ojo hacia el cerebro.',
    datosClave: [
      'Carece de conos y bastones, formando el punto ciego fisiológico.',
      'El cerebro compensa normalmente el punto ciego usando la información de ambos ojos.',
    ],
    informacionAmpliada: 'Punto de convergencia de las fibras retinianas que originan el nervio óptico.',
    relacionAnatomica: 'En la retina posterior, en continuidad con el nervio óptico.',
    enfermedadesIds: ['glaucoma'],
  },
  macula: {
    nombre: 'Mácula',
    capa: 'posterior',
    descripcion: 'Región central especializada de la retina posterior.',
    funcion: 'Permite la visión central detallada necesaria para leer y distinguir rostros.',
    datosClave: [
      'Alta concentración de conos sensibles al color y al detalle.',
      'Alberga en su centro a la fóvea.',
    ],
    informacionAmpliada: 'Se especializa en la discriminación fina de detalles sobre el eje visual principal.',
    relacionAnatomica: 'Polo posterior de la retina, cerca del disco óptico.',
    enfermedadesIds: ['uveitis'],
  },
  fovea: {
    nombre: 'Fóvea',
    capa: 'posterior',
    descripcion: 'Pequeña depresión en el centro exacto de la mácula.',
    funcion: 'Proporciona la mayor agudeza visual y nitidez de todo el ojo.',
    datosClave: [
      'Concentra la mayor densidad de conos de la retina.',
      'Al fijar la vista en un objeto, proyectamos su imagen sobre la fóvea.',
    ],
    informacionAmpliada: 'Es el punto de máxima resolución óptica del sistema visual humano.',
    relacionAnatomica: 'Centro funcional de la mácula en la retina posterior.',
    enfermedadesIds: ['uveitis'],
  },
  limbo: {
    nombre: 'Limbo',
    capa: 'anterior',
    descripcion: 'Borde circular donde se unen la córnea transparente y la esclerótica blanca.',
    funcion: 'Marca la transición entre córnea y esclerótica y participa en la renovación epitelial corneal.',
    datosClave: [
      'Rodea el perímetro externo de la córnea.',
      'Cerca de su base se ubican estructuras clave para el drenaje del humor acuoso.',
    ],
    informacionAmpliada: 'Frontera estructural entre la zona óptica transparente y la cubierta opaca del ojo.',
    relacionAnatomica: 'Perímetro de unión entre córnea y esclerótica.',
    enfermedadesIds: ['conjuntivitis', 'glaucoma'],
  },
}
