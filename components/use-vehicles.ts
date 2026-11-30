'use client'

import { useEffect, useState } from 'react'

export interface Vehicle {
  id: string
  marca: string
  modelo: string
  ano: number
  placa: string
  cor: string
}

export type NewVehicle = Record<'marca' | 'modelo' | 'ano' | 'placa' | 'cor', string>

export const vehicleLabel = (v: Vehicle) => `${v.marca} ${v.modelo} · ${v.placa}`

// Envia a requisição e lança um erro com a mensagem da API
async function request(url: string, init?: RequestInit) {
  const res = await fetch(url, { cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...init })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(json?.error?.message ?? 'Não foi possível concluir a operação.')
  return json
}

/** Veículos do usuário logado, salvos no banco. */
export function useVehicles() {
  const [veiculos, setVeiculos] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    request('/api/vehicles')
      .then((json) => setVeiculos(json.data))
      .catch((e) => setErro(e.message))
      .finally(() => setLoading(false))
  }, [])

  async function adicionar(dados: NewVehicle) {
    const json = await request('/api/vehicles', { method: 'POST', body: JSON.stringify(dados) })
    setVeiculos((atual) => [...atual, json.vehicle])
  }

  async function remover(id: string) {
    await request(`/api/vehicles/${id}`, { method: 'DELETE' })
    setVeiculos((atual) => atual.filter((v) => v.id !== id))
  }

  return { veiculos, loading, erro, adicionar, remover }
}
