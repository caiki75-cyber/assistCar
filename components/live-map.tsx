'use client'

import dynamic from 'next/dynamic'

// Leaflet usa `window`, então o mapa só carrega no navegador
const LiveMap = dynamic(() => import('@/components/tracking-map'), {
  ssr: false,
  loading: () => <div className="empty-state compact-empty"><strong>Carregando mapa…</strong></div>,
})

export default LiveMap
