/**
 * Utilitários de localização, usados no frontend e no backend.
 */

export interface LatLng {
  lat: number
  lng: number
}

/** Raio de busca de pedidos próximos ao provedor (50 km). */
export const SEARCH_RADIUS_METERS = 50_000

/** Uma posição mais antiga que isto é considerada desatualizada. */
export const LOCATION_FRESH_MS = 60_000

/** Intervalos de envio da posição e de consulta ao servidor. */
export const SEND_INTERVAL_MS = 5_000
export const POLL_INTERVAL_MS = 4_000

/** Distância em linha reta, em metros (fórmula de haversine). */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000
  const rad = (d: number) => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function formatDistance(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(meters)} m`
}

/** Estimativa simples, considerando cerca de 30 km/h. */
export const etaMinutes = (meters: number) => Math.max(1, Math.round(meters / 500))

/** Converte latitude/longitude em posição, ou null se ausentes ou fora do intervalo. */
export function toLatLng(latitude: unknown, longitude: unknown): LatLng | null {
  if (typeof latitude !== 'number' || typeof longitude !== 'number') return null
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null
  return { lat: latitude, lng: longitude }
}

export const isFresh = (date: Date | null) => !!date && Date.now() - date.getTime() < LOCATION_FRESH_MS
