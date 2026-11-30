'use client'

import { useEffect, useState } from 'react'
import type { LatLng } from '@/lib/geo'

const OPTIONS: PositionOptions = { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }

const UNSUPPORTED = 'Seu navegador não suporta geolocalização (é preciso HTTPS ou localhost).'

function geoMessage(error: GeolocationPositionError): string {
  return error.code === error.PERMISSION_DENIED
    ? 'Permita o acesso à localização no navegador.'
    : 'Não foi possível obter sua localização.'
}

/** Lê a posição uma única vez. */
export function getPosition(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error(UNSUPPORTED))
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (e) => reject(new Error(geoMessage(e))),
      OPTIONS,
    )
  })
}

/** Acompanha a posição do aparelho enquanto `active` for verdadeiro. */
export function useLivePosition(active: boolean) {
  const [pos, setPos] = useState<LatLng | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!active) return
    if (!navigator.geolocation) {
      setErro(UNSUPPORTED)
      return
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setPos({ lat: p.coords.latitude, lng: p.coords.longitude })
        setErro('')
      },
      (e) => setErro(geoMessage(e)),
      OPTIONS,
    )
    return () => {
      navigator.geolocation.clearWatch(id)
      setPos(null)
      setErro('')
    }
  }, [active])

  return { pos, erro }
}
