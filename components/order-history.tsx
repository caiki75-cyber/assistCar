'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

interface Order {
  id: string
  servico: string
  icone: string
  preco: number
  veiculo: string
  endereco: string
  createdAt: string
  status: 'PENDENTE' | 'ACEITO' | 'CONCLUIDO' | 'CANCELADO'
}

const STATUS = {
  PENDENTE: 'Procurando profissional',
  ACEITO: 'Profissional a caminho',
  CONCLUIDO: 'Concluído',
  CANCELADO: 'Cancelado',
}

const formatPrice = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

/** Lista os pedidos salvos do usuário logado. */
export default function OrderHistory({ onTrack }: { onTrack: (id: string) => void }) {
  const [pedidos, setPedidos] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const [semSessao, setSemSessao] = useState(false)

  useEffect(() => {
    async function carregar() {
      try {
        const res = await fetch('/api/historico', { cache: 'no-store' })
        if (res.status === 401) {
          setSemSessao(true)
          return
        }
        if (!res.ok) throw new Error()
        setPedidos((await res.json()).data)
      } catch {
        setErro('Não foi possível carregar o histórico.')
      } finally {
        setLoading(false)
      }
    }
    carregar()
  }, [])

  if (loading) {
    return <div className="empty-state"><span>⏳</span><strong>Carregando histórico…</strong></div>
  }

  if (semSessao) {
    return (
      <div className="empty-state">
        <span>🔒</span>
        <strong>Entre na sua conta</strong>
        <p>Faça login para ver seus pedidos.</p>
        <Link href="/login">Entrar</Link>
      </div>
    )
  }

  if (erro) {
    return <div className="login-feedback error"><span>✕</span><p>{erro}</p></div>
  }

  if (pedidos.length === 0) {
    return (
      <div className="empty-state">
        <span>◷</span>
        <strong>Nenhum pedido ainda</strong>
        <p>Os serviços que você solicitar aparecerão aqui.</p>
      </div>
    )
  }

  return (
    <ul className="order-history">
      {pedidos.map((p) => (
        <li key={p.id}>
          <span className="service-icon">{p.icone}</span>
          <div>
            <div className="order-history-title"><strong>{p.servico}</strong><b>{formatPrice(p.preco)}</b></div>
            <small>{p.veiculo}</small>
            <small>{p.endereco}</small>
            <small><time dateTime={p.createdAt}>{formatDate(p.createdAt)}</time> · {STATUS[p.status]}</small>
            {(p.status === 'PENDENTE' || p.status === 'ACEITO') && (
              <button className="link-button" type="button" onClick={() => onTrack(p.id)}>Acompanhar no mapa</button>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
