import type { ReactNode } from 'react'

function trazoEstructura(id: string): ReactNode {
  switch (id) {
    case 'cornea':
      return <>
        <path d="M5.5 18.2c2.4-7 7.4-11.2 14-12" stroke="url(#icoCianVioleta)" strokeWidth="2.4" />
        <path d="M8.8 19.6c2.1-5 5.8-8.2 11.2-9" stroke="#c882ff" strokeWidth="1.5" strokeDasharray="2.4 2.4" />
        <path d="M4.5 12h4.2M5.8 7.8l3.2 1.6M6.2 15.8l2.8-1" stroke="#8ff1ff" strokeWidth="1.4" />
      </>
    case 'iris':
      return <>
        <circle cx="12" cy="12" r="8.6" fill="url(#icoHaloIris)" stroke="url(#icoVioletaCian)" strokeWidth="1.9" />
        <circle cx="12" cy="12" r="6" stroke="#7feaff" strokeWidth="1.1" strokeOpacity="0.65" />
        <circle cx="12" cy="12" r="3.2" fill="#050b24" stroke="#53e3ff" strokeWidth="1.9" />
        <path d="M12 3.8v2.6M12 17.6v2.6M3.8 12h2.6M17.6 12h2.6M6.2 6.2l1.8 1.8M16 16l1.8 1.8M17.8 6.2L16 8M8 16l-1.8 1.8" stroke="#c8f4ff" strokeWidth="1.25" />
        <circle cx="10.7" cy="10.6" r="0.95" fill="#ffffff" stroke="none" />
      </>
    case 'pupila':
      return <>
        <circle cx="12" cy="12" r="8.5" fill="rgba(134,82,255,0.16)" stroke="#a774ff" strokeWidth="1.5" strokeDasharray="3 2.2" />
        <circle cx="12" cy="12" r="4.8" fill="#03071a" stroke="#38d6f5" strokeWidth="2.2" />
        <circle cx="10.4" cy="10.2" r="1.2" fill="#b4f6ff" stroke="none" />
      </>
    case 'cristalino':
      return <>
        <path d="M12 3.2c4.1 2.5 5.9 5.5 5.9 8.8s-1.8 6.3-5.9 8.8c-4.1-2.5-5.9-5.5-5.9-8.8s1.8-6.3 5.9-8.8Z" fill="url(#icoCristal)" stroke="#49e2ff" strokeWidth="2" />
        <path d="M12 5.6v12.8" stroke="#d18eff" strokeWidth="1.4" strokeDasharray="2.2 2.2" />
        <path d="M9.5 7.4c1.2 2.6 1.2 6.6 0 9.2" stroke="#c8f7ff" strokeWidth="1.15" opacity="0.7" />
      </>
    case 'retina':
      return <>
        <path d="M16 3.8a8.4 8.4 0 1 1 0 16.4" stroke="url(#icoVioletaCian)" strokeWidth="2.3" />
        <path d="M14.5 6.4a5.8 5.8 0 1 1 0 11.2" stroke="#45e0ff" strokeWidth="1.5" />
        <circle cx="7.2" cy="9.2" r="1.15" fill="#82f0ff" stroke="none" />
        <circle cx="6.5" cy="12" r="1.15" fill="#df9eff" stroke="none" />
        <circle cx="7.2" cy="14.8" r="1.15" fill="#82f0ff" stroke="none" />
      </>
    case 'nervio_optico':
      return <>
        <circle cx="7.2" cy="12" r="4.2" fill="rgba(56,214,245,0.16)" stroke="#45e0ff" strokeWidth="1.9" />
        <path d="M11.2 9.8h9.5M11.5 12h9.2M11.2 14.2h9.5" stroke="url(#icoCianVioleta)" strokeWidth="1.9" />
        <path d="M14.6 8.8v6.4M18 8.8v6.4" stroke="#8ef2ff" strokeWidth="1.2" opacity="0.85" />
      </>
    case 'esclerotica':
      return <>
        <circle cx="12" cy="12" r="8.6" fill="rgba(220,234,255,0.08)" stroke="#eef3ff" strokeWidth="2.3" />
        <circle cx="12" cy="12" r="5.4" stroke="#b374ff" strokeWidth="1.5" strokeDasharray="3 2.4" />
      </>
    case 'coroides':
      return <>
        <circle cx="12" cy="12" r="8.3" fill="rgba(162,74,255,0.12)" stroke="#c374ff" strokeWidth="2" />
        <path d="M6.2 9.4c2.1 1.3 4-.9 5.8.8s3.5-.7 5.8 1.2M6 14.6c2.3-1.1 4.1.9 6-.8s3.5.9 5.8-.8" stroke="#45e0ff" strokeWidth="1.7" />
      </>
    case 'humor_vitreo':
      return <>
        <circle cx="12" cy="12" r="8.1" fill="url(#icoHaloIris)" stroke="#b372ff" strokeWidth="1.8" />
        <circle cx="9.6" cy="9.8" r="1.5" stroke="#53e3ff" strokeWidth="1.4" />
        <circle cx="14.6" cy="13.6" r="2.1" stroke="#53e3ff" strokeWidth="1.4" />
        <circle cx="10.4" cy="15.3" r="1" fill="#8ff1ff" stroke="none" />
      </>
    case 'humor_acuoso':
      return <>
        <path d="M12 3.8c3 4.2 6.1 7.1 6.1 10.6a6.1 6.1 0 1 1-12.2 0c0-3.5 3.1-6.4 6.1-10.6Z" fill="url(#icoCristal)" stroke="#49e2ff" strokeWidth="2" />
        <path d="M9.5 15.2a2.7 2.7 0 0 0 2.7 2.3" stroke="#d5a6ff" strokeWidth="1.6" />
      </>
    case 'cuerpo_ciliar':
      return <>
        <circle cx="12" cy="12" r="8.2" fill="rgba(162,74,255,0.12)" stroke="#c274ff" strokeWidth="2.1" />
        <circle cx="12" cy="12" r="4.6" stroke="#45e0ff" strokeWidth="1.7" />
        <path d="M12 3.8v3.6M12 16.6v3.6M3.8 12h3.6M16.6 12h3.6" stroke="#e0b6ff" strokeWidth="1.5" />
      </>
    case 'procesos_ciliares':
      return <>
        <path d="M4.2 15.2c1.6-5.2 3.1-5.2 4.7 0s3.1-5.2 4.7 0 3.1-5.2 4.7 0 1.4-2.9 1.8-4" stroke="#45e0ff" strokeWidth="2" />
        <path d="M4.2 18.2h15.6" stroke="#c374ff" strokeWidth="1.9" />
        <circle cx="6.6" cy="8.4" r="1.15" fill="#88f2ff" stroke="none" />
        <circle cx="12" cy="7" r="1.15" fill="#d896ff" stroke="none" />
        <circle cx="17.4" cy="8.4" r="1.15" fill="#88f2ff" stroke="none" />
      </>
    case 'ligamentos_suspensorios':
      return <>
        <ellipse cx="12" cy="12" rx="3.6" ry="5.8" fill="url(#icoCristal)" stroke="#49e2ff" strokeWidth="1.9" />
        <path d="M3.8 7.4l4.8 2M3.8 12h4.4M3.8 16.6l4.8-2M20.2 7.4l-4.8 2M20.2 12h-4.4M20.2 16.6l-4.8-2" stroke="#cb84ff" strokeWidth="1.6" />
      </>
    case 'disco_optico':
      return <>
        <circle cx="12" cy="12" r="7.8" fill="rgba(128,96,240,0.12)" stroke="#9e84f5" strokeWidth="1.6" />
        <circle cx="13.8" cy="12" r="3.1" fill="rgba(56,214,245,0.28)" stroke="#49e2ff" strokeWidth="2" />
        <path d="M10.8 11.2 6 8.4M10.8 12.8 6 15.6M12.5 9.1 10 5.4M12.5 14.9 10 18.6" stroke="#d08eff" strokeWidth="1.4" />
      </>
    case 'macula':
      return <>
        <circle cx="12" cy="12" r="8" stroke="#9682f0" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="4.8" fill="rgba(185,107,255,0.26)" stroke="#cf82ff" strokeWidth="1.9" />
        <circle cx="12" cy="12" r="1.7" fill="#49e2ff" stroke="none" />
      </>
    case 'fovea':
      return <>
        <path d="M3.4 10.4h4.3c1.4 0 2.5 4.4 4.3 4.4s2.9-4.4 4.3-4.4h4.3" stroke="#45e0ff" strokeWidth="2.1" />
        <path d="M4.8 16h14.4" stroke="#c374ff" strokeWidth="1.5" strokeDasharray="2.4 2.4" />
        <circle cx="12" cy="10" r="1.4" fill="#df9eff" stroke="none" />
      </>
    case 'limbo':
      return <>
        <path d="M4.8 17.2a9.2 9.2 0 0 1 7.2-12.2" stroke="#eef3ff" strokeWidth="2.1" />
        <path d="M12 5a9.2 9.2 0 0 1 7.2 12.2" stroke="#45e0ff" strokeWidth="2.1" />
        <path d="M12 3.2v17.6" stroke="#c672ff" strokeWidth="1.6" strokeDasharray="2.4 2.4" />
      </>
    default:
      return <>
        <path d="M2.2 12s3.7-6.4 9.8-6.4 9.8 6.4 9.8 6.4-3.7 6.4-9.8 6.4-9.8-6.4-9.8-6.4Z" fill="url(#icoHaloIris)" stroke="url(#icoCianVioleta)" strokeWidth="1.9" />
        <circle cx="12" cy="12" r="3.2" fill="#060e2a" stroke="#53e3ff" strokeWidth="1.9" />
        <circle cx="11" cy="11" r="0.9" fill="#ffffff" stroke="none" />
      </>
  }
}

export function IconoEstructuraOjo({
  estructuraId,
  grande = false,
}: {
  estructuraId?: string | null
  grande?: boolean
}) {
  const tamano = grande ? 54 : 34
  return <span className={`expIconoAnatomico${grande ? ' grande' : ''}`} aria-hidden="true">
    <svg
      viewBox="0 0 24 24"
      width={tamano}
      height={tamano}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id="icoCianVioleta" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#45e6ff" />
          <stop offset="100%" stopColor="#c76dff" />
        </linearGradient>
        <linearGradient id="icoVioletaCian" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#d074ff" />
          <stop offset="100%" stopColor="#3adcf5" />
        </linearGradient>
        <radialGradient id="icoHaloIris" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#56e6ff" stopOpacity="0.34" />
          <stop offset="65%" stopColor="#9e4dff" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0a1642" stopOpacity="0.1" />
        </radialGradient>
        <linearGradient id="icoCristal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#56e6ff" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#b96bff" stopOpacity="0.18" />
        </linearGradient>
      </defs>
      {trazoEstructura(estructuraId ?? '')}
    </svg>
  </span>
}
