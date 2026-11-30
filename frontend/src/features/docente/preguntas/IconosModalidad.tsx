import type { ModalidadPreguntaId } from './motorPreguntas'

export function IconoModalidad({
  modalidad,
  size = 20,
}: {
  modalidad: ModalidadPreguntaId
  size?: number
}) {
  switch (modalidad) {
    case 'ALTERNATIVAS':
      return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 7h10M9 12h10M9 17h10" />
        <circle cx="5" cy="7" r="1.2" fill="currentColor" stroke="none" />
        <circle cx="5" cy="12" r="1.2" fill="currentColor" stroke="none" />
        <circle cx="5" cy="17" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    case 'VERDADERO_FALSO':
      return <svg viewBox="0 0 28 24" width={Math.round(size * 1.15)} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="8.5" cy="12" r="6" />
        <path d="m6 12.2 1.7 1.8 3.5-3.8" />
        <circle cx="19.5" cy="12" r="6" />
        <path d="m17.3 9.8 4.4 4.4M21.7 9.8l-4.4 4.4" />
      </svg>
    case 'COMPLETAR_ESPACIOS':
      return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 7h8M9 7v9" />
        <path d="M12 17h8" />
      </svg>
    case 'ORDENAR_SECUENCIA':
      return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 6.5h9M10 12h9M10 17.5h9" />
        <text x="5.5" y="8.2" textAnchor="middle" fill="currentColor" stroke="none" fontSize="6.5" fontWeight="700">1</text>
        <text x="5.5" y="13.8" textAnchor="middle" fill="currentColor" stroke="none" fontSize="6.5" fontWeight="700">2</text>
        <text x="5.5" y="19.2" textAnchor="middle" fill="currentColor" stroke="none" fontSize="6.5" fontWeight="700">3</text>
      </svg>
    case 'RELACIONAR_CONCEPTOS':
      return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="6.5" cy="17.5" r="2.7" />
        <circle cx="17.5" cy="6.5" r="2.7" />
        <path d="m8.6 15.4 6.8-6.8" />
      </svg>
    case 'IDENTIFICACION_3D':
      return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3.5 4.5 7.7v8.6L12 20.5l7.5-4.2V7.7L12 3.5Z" />
        <path d="M4.5 7.7 12 12l7.5-4.3M12 12v8.5" />
      </svg>
    case 'ETIQUETADO_ANATOMICO':
      return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 11.2V5a1 1 0 0 0-1-1h-6.2a1 1 0 0 0-.7.3L4.4 12a1.4 1.4 0 0 0 0 2l5.6 5.6a1.4 1.4 0 0 0 2 0l7.7-7.7a1 1 0 0 0 .3-.7Z" />
        <circle cx="15.8" cy="8.2" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    case 'CLASIFICACION':
      return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 4 4 8.2 12 12.4 20 8.2 12 4Z" />
        <path d="m4 12.2 8 4.2 8-4.2" />
        <path d="m4 16.2 8 4.2 8-4.2" />
      </svg>
  }
}
