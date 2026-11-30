'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import LiveMap from '@/components/live-map'
import { distanceMeters, etaMinutes, formatDistance, POLL_INTERVAL_MS, SEND_INTERVAL_MS, type LatLng } from '@/lib/geo'
import { useLivePosition } from '@/lib/use-live-position'

interface ActiveOrder {
  id: string
  servico: string
  veiculo: string
  endereco: string
  cliente: string
  telefone: string
  posicao: LatLng | null
}

interface PendingOrder {
  id: string
  servico: string
  veiculo: string
  distancia: number
}

async function send(url: string, method: string, body: unknown) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!res.ok) {
    const json = await res.json().catch(() => null)
    throw new Error(json?.error?.message ?? 'Não foi possível concluir a operação.')
  }
}

const message = (e: unknown) => (e instanceof Error ? e.message : 'Erro de conexão. Tente novamente.')

/**
 * Estado online do provedor. Deve ficar no componente principal, para a
 * posição continuar sendo enviada ao trocar de aba.
 */
export function useProviderPresence() {
  const [online, setOnline] = useState(false)
  const [erroEnvio, setErroEnvio] = useState('')
  const { pos, erro: erroGps } = useLivePosition(online)

  const posRef = useRef(pos)
  posRef.current = pos
  const temPosicao = pos !== null

  useEffect(() => {
    if (!online || !temPosicao) return
    const enviar = () => {
      const p = posRef.current
      if (!p) return
      send('/api/provider/location', 'PUT', { online: true, latitude: p.lat, longitude: p.lng })
        .then(() => setErroEnvio(''))
        .catch((e) => setErroEnvio(message(e)))
    }
    enviar()
    const timer = setInterval(enviar, SEND_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [online, temPosicao])

  async function alternar() {
    setErroEnvio('')
    if (!online) {
      setOnline(true)
      return
    }
    setOnline(false)
    try {
      await send('/api/provider/location', 'PUT', { online: false })
    } catch (e) {
      setErroEnvio(message(e))
    }
  }

  return { online, pos, erro: erroGps || erroEnvio, alternar }
}

export default function ProviderOrders({ presence }: { presence: ReturnType<typeof useProviderPresence> }) {
  const { online, pos, erro: erroPresenca, alternar } = presence
  const [ativo, setAtivo] = useState<ActiveOrder | null>(null)
  const [pendentes, setPendentes] = useState<PendingOrder[]>([])
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)
  // Pedido em andamento visto na última consulta (para avisar se o cliente cancelar)
  const ativoAnterior = useRef<string | null>(null)

  const consultar = useCallback(async () => {
    try {
      const res = await fetch('/api/provider/orders', { cache: 'no-store' })
      const json = await res.json()
      if (!res.ok) throw new Error(json?.error?.message)
      if (ativoAnterior.current && !json.ativo) setAviso('O atendimento foi encerrado pelo cliente.')
      ativoAnterior.current = json.ativo?.id ?? null
      setAtivo(json.ativo)
      setPendentes(json.pendentes)
      setErro('')
    } catch (e) {
      setErro((e instanceof Error && e.message) || 'Sem conexão. Tentando novamente…')
    }
  }, [])

  useEffect(() => {
    consultar()
    const timer = setInterval(consultar, POLL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [consultar])

  async function agir(id: string, action: 'aceitar' | 'concluir' | 'desistir') {
    setEnviando(true)
    setAviso('')
    try {
      await send(`/api/provider/orders/${id}`, 'PATCH', { action })
      // Encerrado pelo próprio provedor: não avisar como cancelamento
      if (action !== 'aceitar') ativoAnterior.current = null
      await consultar()
    } catch (e) {
      setErro(message(e))
    } finally {
      setEnviando(false)
    }
  }

  const metros = ativo?.posicao && pos ? distanceMeters(pos, ativo.posicao) : null

  return (
    <>
      <button type="button" className={`online-toggle ${online ? 'on' : ''}`} aria-pressed={online} onClick={alternar}>
        {online ? '🟢 Online · toque para ficar offline' : '⚪ Offline · toque para ficar online'}
      </button>

      {erroPresenca && <div className="login-feedback error"><span>✕</span><p>{erroPresenca}</p></div>}
      {erro && <div className="login-feedback error"><span>✕</span><p>{erro}</p></div>}
      {aviso && <div className="login-feedback info"><span>✓</span><p>{aviso}</p></div>}

      {ativo ? (
        <div className="profile-card">
          {ativo.posicao
            ? <LiveMap user={ativo.posicao} driver={pos} />
            : <div className="empty-state compact-empty"><strong>Cliente sem localização</strong></div>}
          <div className="profile-data">
            <p><strong>{ativo.servico}</strong><br /><small>{ativo.veiculo || 'Sem veículo informado'}</small></p>
            <p><small>Cliente</small><br /><strong>{ativo.cliente}</strong><br /><a href={`tel:${ativo.telefone.replace(/\D/g, '')}`}>{ativo.telefone}</a></p>
            <p><small>Endereço</small><br /><strong>{ativo.endereco}</strong></p>
            <p><small>Distância em linha reta</small><br /><strong>{metros === null ? 'Fique online para o cliente ver sua posição' : `${formatDistance(metros)} · ~${etaMinutes(metros)} min`}</strong></p>
          </div>
          <button className="primary-button" type="button" disabled={enviando} onClick={() => agir(ativo.id, 'concluir')}>Concluir atendimento</button>
          <button className="link-button" type="button" disabled={enviando} onClick={() => agir(ativo.id, 'desistir')}>Desistir do atendimento</button>
        </div>
      ) : !online ? (
        <div className="empty-state"><span>📍</span><strong>Você está offline</strong><p>Fique online para receber pedidos próximos.</p></div>
      ) : pendentes.length === 0 ? (
        <div className="empty-state"><span>⏳</span><strong>{pos ? 'Nenhum pedido por perto' : 'Obtendo sua localização…'}</strong><p>Aparecem pedidos dos seus serviços em até 50 km.</p></div>
      ) : (
        <ul className="order-history">
          {pendentes.map((p) => (
            <li key={p.id}>
              <div>
                <div className="order-history-title"><strong>{p.servico}</strong><b>{formatDistance(p.distancia)}</b></div>
                {p.veiculo && <small>{p.veiculo}</small>}
                <button className="primary-button" type="button" disabled={enviando} onClick={() => agir(p.id, 'aceitar')}>Aceitar</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
