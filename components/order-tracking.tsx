'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import ConfirmModal from '@/components/confirm-modal'
import LiveMap from '@/components/live-map'
import { distanceMeters, etaMinutes, formatDistance, POLL_INTERVAL_MS, SEND_INTERVAL_MS, type LatLng } from '@/lib/geo'
import { useLivePosition } from '@/lib/use-live-position'

interface Tracking {
  pedido: {
    status: 'PENDENTE' | 'ACEITO' | 'CONCLUIDO' | 'CANCELADO'
    servico: string
    endereco: string
    posicao: LatLng | null
  }
  provedor: { nome: string; telefone: string; posicao: LatLng | null } | null
}

/** Acompanhamento do pedido pelo cliente, com a posição real do provedor. */
export default function OrderTracking({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const [dados, setDados] = useState<Tracking | null>(null)
  const [erro, setErro] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const [cancelando, setCancelando] = useState(false)
  const [erroCancelar, setErroCancelar] = useState('')

  const status = dados?.pedido.status
  const aberto = !status || status === 'PENDENTE' || status === 'ACEITO'
  const { pos, erro: erroGps } = useLivePosition(aberto)

  const consultar = useCallback(async () => {
    try {
      const res = await fetch(`/api/historico/${orderId}`, { cache: 'no-store' })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error?.message)
      setDados(json)
      setErro('')
    } catch (e) {
      setErro((e instanceof Error && e.message) || 'Sem conexão. Tentando novamente…')
    }
  }, [orderId])

  // Consulta periódica enquanto o pedido estiver aberto
  useEffect(() => {
    if (!aberto) return
    consultar()
    const timer = setInterval(consultar, POLL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [aberto, consultar])

  // Envia a posição do cliente para o provedor
  const posRef = useRef(pos)
  posRef.current = pos
  const temPosicao = pos !== null
  useEffect(() => {
    if (!aberto || !temPosicao) return
    const enviar = () => {
      const p = posRef.current
      if (!p) return
      fetch(`/api/historico/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latitude: p.lat, longitude: p.lng }),
      }).catch(() => { })
    }
    enviar()
    const timer = setInterval(enviar, SEND_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [aberto, temPosicao, orderId])

  async function cancelar() {
    setCancelando(true)
    setErroCancelar('')
    try {
      const res = await fetch(`/api/historico/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'CANCELADO' }),
      })
      if (!res.ok) throw new Error((await res.json())?.error?.message)
      setConfirmando(false)
      await consultar()
    } catch (e) {
      setErroCancelar((e instanceof Error && e.message) || 'Não foi possível cancelar.')
    } finally {
      setCancelando(false)
    }
  }

  if (!dados) {
    return (
      <div className="profile-card">
        <div className="empty-state compact-empty"><span>⏳</span><strong>Carregando pedido…</strong>{erro && <p>{erro}</p>}</div>
        <button className="primary-button" type="button" onClick={onClose}>Voltar ao início</button>
      </div>
    )
  }

  const { pedido, provedor } = dados

  if (!aberto) {
    const concluido = pedido.status === 'CONCLUIDO'
    return (
      <div className="profile-card">
        <div className="empty-state compact-empty">
          <span>{concluido ? '✅' : '✕'}</span>
          <strong>{concluido ? 'Atendimento concluído' : 'Pedido cancelado'}</strong>
          <p>{pedido.servico} · {pedido.endereco}</p>
        </div>
        <button className="primary-button" type="button" onClick={onClose}>Voltar ao início</button>
      </div>
    )
  }

  const cliente = pos ?? pedido.posicao
  const metros = cliente && provedor?.posicao ? distanceMeters(provedor.posicao, cliente) : null

  return (
    <div className="profile-card">
      {cliente
        ? <LiveMap user={cliente} driver={provedor?.posicao} />
        : <div className="empty-state compact-empty"><strong>Obtendo sua localização…</strong></div>}

      <div className="profile-data">
        <p>
          <strong>{provedor ? 'Profissional a caminho' : '⏳ Procurando profissional…'}</strong><br />
          <small>{pedido.servico} · {pedido.endereco}</small>
        </p>
        {provedor && (
          <p>
            <small>Profissional</small><br />
            <strong>{provedor.nome}</strong><br />
            <a href={`tel:${provedor.telefone.replace(/\D/g, '')}`}>{provedor.telefone}</a>
          </p>
        )}
        {provedor && (
          <p>
            <small>Distância em linha reta</small><br />
            <strong>{metros === null ? 'Aguardando localização do profissional…' : `${formatDistance(metros)} · ~${etaMinutes(metros)} min`}</strong>
          </p>
        )}
      </div>

      {erroGps && <div className="login-feedback error"><span>✕</span><p>{erroGps}</p></div>}
      {erro && <div className="login-feedback error"><span>✕</span><p>{erro}</p></div>}

      <button className="primary-button" type="button" onClick={() => { setErroCancelar(''); setConfirmando(true) }}>Cancelar pedido</button>

      {confirmando && (
        <ConfirmModal
          icon="✕"
          title="Cancelar pedido?"
          message={<>O pedido de <strong>{pedido.servico}</strong> será encerrado.</>}
          confirmLabel="Cancelar pedido"
          cancelLabel="Voltar"
          loadingLabel="Cancelando…"
          loading={cancelando}
          error={erroCancelar}
          onConfirm={cancelar}
          onCancel={() => setConfirmando(false)}
        />
      )}
    </div>
  )
}
