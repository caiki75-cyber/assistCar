'use client'

import { useEffect, useState } from 'react'
import ConfirmModal from '@/components/confirm-modal'
import LogoutButton from '@/components/logout-button'
import { AvatarUpload, usePhotoUpload } from '@/components/photo-upload'
import ProviderOrders, { useProviderPresence } from '@/components/provider-orders'
import { isValidDocument, isValidPhone, maskDocument, maskMoney, maskPhone, onlyDigits } from '@/lib/masks'

type Tab = 'pedidos' | 'empresa' | 'servicos'

interface ProviderService {
  id: string
  nome: string
  icone: string
  descricao: string
  preco: number
}

interface Company {
  nome: string
  documento: string
  telefone: string
  endereco: string
  descricao: string
  services: ProviderService[]
}

interface CatalogService {
  id: string
  name: string
  description: string
  icon: string
  basePrice: number
}

const formatPrice = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)

// Envia a requisição e lança um erro com a mensagem da API
async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(json?.error?.message ?? 'Não foi possível concluir a operação.')
  return json as T
}

const message = (e: unknown) => (e instanceof Error ? e.message : 'Erro de conexão. Tente novamente.')

function Feedback({ type, children }: { type: 'error' | 'info'; children: React.ReactNode }) {
  return (
    <div className={`login-feedback ${type}`}>
      <span>{type === 'error' ? '✕' : '✓'}</span>
      <p>{children}</p>
    </div>
  )
}

export default function ProviderApp({ userName, photo, onPhotoChange, onLogout }: {
  photo?: string | null
  onPhotoChange: (photo: string | null) => void
  userName: string
  onLogout: () => void
}) {
  const [tab, setTab] = useState<Tab>('empresa')
  const [company, setCompany] = useState<Company | null>(null)
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')
  const presence = useProviderPresence()
  const upload = usePhotoUpload(onPhotoChange)
  // Permite fechar o aviso de foto até a próxima abertura da página
  const [avisoFechado, setAvisoFechado] = useState(false)

  useEffect(() => {
    api<{ company: Company | null }>('/api/provider')
      .then((json) => {
        setCompany(json.company)
        // Com a empresa já cadastrada, começa pelos pedidos
        if (json.company) setTab('pedidos')
      })
      .catch((e) => setErro(message(e)))
      .finally(() => setLoading(false))
  }, [])

  return (
    <section className="screen profile-screen">
      {!photo && !avisoFechado && (
        <div className="photo-notice" role="status">
          <span aria-hidden="true">📷</span>
          <p><strong>Adicione sua foto</strong><small>Complete seu perfil de provedor.</small></p>
          <button type="button" className="photo-notice-action" onClick={upload.open} disabled={upload.busy}>{upload.busy ? 'Enviando…' : 'Adicionar'}</button>
          <button type="button" className="photo-notice-close" aria-label="Fechar aviso" onClick={() => setAvisoFechado(true)}>×</button>
        </div>
      )}
      {upload.input}
      <header className="app-header">
        <div className="brand"><span className="brand-mark">A</span><strong>Assist<span>Car</span></strong></div>
        <LogoutButton className="provider-logout" label="Sair" onLogout={onLogout} />
      </header>

      <div className="profile-heading">
        <AvatarUpload photo={photo} fallback="🔧" upload={upload} />
        <div>
          <p className="eyebrow">Provedor de serviço</p>
          <h1>{company?.nome ?? userName}</h1>
          <p className="muted">{company ? 'Gerencie sua empresa e seus serviços' : 'Cadastre sua empresa para começar'}</p>
        </div>
      </div>

      {upload.error && <Feedback type="error">{upload.error}</Feedback>}

      {loading ? (
        <div className="empty-state"><span>⏳</span><strong>Carregando…</strong></div>
      ) : erro ? (
        <Feedback type="error">{erro}</Feedback>
      ) : tab === 'empresa' ? (
        <CompanyForm company={company} onSaved={setCompany} />
      ) : !company ? (
        <div className="empty-state">
          <span>🏢</span>
          <strong>Cadastre sua empresa primeiro</strong>
          <p>Depois você poderá adicionar os serviços que ela oferece.</p>
          <button className="primary-button" type="button" onClick={() => setTab('empresa')}>Cadastrar empresa</button>
        </div>
      ) : tab === 'pedidos' ? (
        <ProviderOrders presence={presence} />
      ) : (
        <Services company={company} onChange={setCompany} />
      )}

      <nav className="bottom-nav">
        <button className={tab === 'pedidos' ? 'active' : ''} onClick={() => setTab('pedidos')}>📍<span>Pedidos</span></button>
        <button className={tab === 'empresa' ? 'active' : ''} onClick={() => setTab('empresa')}>🏢<span>Empresa</span></button>
        <button className={tab === 'servicos' ? 'active' : ''} onClick={() => setTab('servicos')}>🛠️<span>Serviços</span></button>
      </nav>
    </section>
  )
}

function CompanyForm({ company, onSaved }: {
  company: Company | null
  onSaved: (c: Company) => void
}) {
  const [nome, setNome] = useState(company?.nome ?? '')
  const [documento, setDocumento] = useState(maskDocument(company?.documento ?? ''))
  const [telefone, setTelefone] = useState(maskPhone(company?.telefone ?? ''))
  const [endereco, setEndereco] = useState(company?.endereco ?? '')
  const [descricao, setDescricao] = useState(company?.descricao ?? '')
  const [salvando, setSalvando] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'error' | 'info'; text: string } | null>(null)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setFeedback(null)
    if (!isValidDocument(documento)) {
      setFeedback({ type: 'error', text: 'CNPJ ou CPF inválido. Confira os dígitos.' })
      return
    }
    if (!isValidPhone(telefone)) {
      setFeedback({ type: 'error', text: 'Telefone inválido. Use (11) 91234-5678 ou (11) 3123-4567.' })
      return
    }
    setSalvando(true)
    try {
      const json = await api<{ company: Company }>('/api/provider', {
        method: 'PUT',
        body: JSON.stringify({ nome, documento, telefone, endereco, descricao }),
      })
      onSaved(json.company)
      setFeedback({ type: 'info', text: 'Empresa salva com sucesso!' })
    } catch (err) {
      setFeedback({ type: 'error', text: message(err) })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form className="login-form" onSubmit={handleSubmit}>
      <label htmlFor="empresa-nome">Nome da empresa</label>
      <input id="empresa-nome" required maxLength={300} placeholder="Ex.: Auto Socorro Silva" value={nome} onChange={(e) => setNome(e.target.value)} />

      <label htmlFor="empresa-documento">CNPJ ou CPF</label>
      <input id="empresa-documento" required autoCapitalize="characters" maxLength={18} placeholder="00.000.000/0000-00" value={documento} onChange={(e) => setDocumento(maskDocument(e.target.value))} />

      <label htmlFor="empresa-telefone">Telefone de atendimento</label>
      <input id="empresa-telefone" type="tel" inputMode="numeric" required maxLength={15} placeholder="(00) 00000-0000" value={telefone} onChange={(e) => setTelefone(maskPhone(e.target.value))} />

      <label htmlFor="empresa-endereco">Endereço</label>
      <input id="empresa-endereco" required maxLength={300} placeholder="Rua, número, bairro, cidade" value={endereco} onChange={(e) => setEndereco(e.target.value)} />

      <label htmlFor="empresa-descricao">Sobre a empresa (opcional)</label>
      <input id="empresa-descricao" maxLength={300} placeholder="Ex.: Atendimento 24h na região" value={descricao} onChange={(e) => setDescricao(e.target.value)} />

      {feedback && <Feedback type={feedback.type}>{feedback.text}</Feedback>}

      <button className="primary-button login-button" type="submit" disabled={salvando}>
        {salvando ? 'Salvando…' : company ? 'Salvar alterações' : 'Cadastrar empresa'}
      </button>
    </form>
  )
}

function Services({ company, onChange }: {
  company: Company
  onChange: (c: Company) => void
}) {
  const [aberto, setAberto] = useState(false)
  const [catalogo, setCatalogo] = useState<CatalogService[]>([])
  const [escolhido, setEscolhido] = useState('') // id do catálogo; '' = personalizado
  const [nome, setNome] = useState('')
  const [icone, setIcone] = useState('🛠️')
  const [descricao, setDescricao] = useState('')
  const [preco, setPreco] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  // Serviço aguardando confirmação no modal (null = modal fechado)
  const [paraRemover, setParaRemover] = useState<ProviderService | null>(null)
  const [removendo, setRemovendo] = useState(false)
  const [erroRemocao, setErroRemocao] = useState('')

  useEffect(() => {
    api<{ data: CatalogService[] }>('/api/service-types?limit=100')
      .then((json) => setCatalogo(json.data ?? []))
      .catch(() => setCatalogo([]))
  }, [])

  // Serviços do catálogo que a empresa ainda não oferece
  const disponiveis = catalogo.filter(
    (c) => !company.services.some((s) => s.nome.toLowerCase() === c.name.toLowerCase()),
  )

  // Preenche o formulário a partir de um serviço do catálogo
  function selecionar(id: string) {
    const item = catalogo.find((c) => c.id === id)
    setEscolhido(id)
    setNome(item?.name ?? '')
    setIcone(item?.icon ?? '🛠️')
    setDescricao(item?.description ?? '')
    setPreco(item ? maskMoney(String(item.basePrice)) : '')
    setErro('')
  }

  function fechar() {
    selecionar('')
    setAberto(false)
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErro('')
    const centavos = Number(onlyDigits(preco))
    if (centavos <= 0) {
      setErro('Informe um preço maior que zero.')
      return
    }
    setSalvando(true)
    try {
      const json = await api<{ service: ProviderService }>('/api/provider/services', {
        method: 'POST',
        body: JSON.stringify({ nome, icone, descricao, preco: centavos }),
      })
      onChange({ ...company, services: [...company.services, json.service] })
      fechar()
    } catch (err) {
      setErro(message(err))
    } finally {
      setSalvando(false)
    }
  }

  function pedirRemocao(service: ProviderService) {
    setErroRemocao('')
    setParaRemover(service)
  }

  async function remover() {
    if (!paraRemover) return
    const { id } = paraRemover
    setErroRemocao('')
    setRemovendo(true)
    try {
      await api(`/api/provider/services/${id}`, { method: 'DELETE' })
      onChange({ ...company, services: company.services.filter((s) => s.id !== id) })
      setParaRemover(null)
    } catch (err) {
      setErroRemocao(message(err))
    } finally {
      setRemovendo(false)
    }
  }

  return (
    <>
      <div className="section-heading">
        <h2>Serviços oferecidos</h2>
        <button className="add-service" type="button" aria-label={aberto ? 'Fechar' : 'Adicionar serviço'} onClick={() => (aberto ? fechar() : setAberto(true))}>
          {aberto ? '×' : '+'}
        </button>
      </div>

      {erro && <Feedback type="error">{erro}</Feedback>}

      {aberto && (
        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="servico-tipo">Tipo de serviço</label>
          <select id="servico-tipo" className="empty-field" value={escolhido} onChange={(e) => selecionar(e.target.value)}>
            <option value="">➕ Outro serviço (personalizado)</option>
            {disponiveis.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
          </select>

          <label htmlFor="servico-nome">Nome do serviço</label>
          <input id="servico-nome" required maxLength={80} readOnly={escolhido !== ''} placeholder="Ex.: Funilaria" value={nome} onChange={(e) => setNome(e.target.value)} />

          <label htmlFor="servico-descricao">Descrição</label>
          <input id="servico-descricao" maxLength={300} placeholder="O que está incluso" value={descricao} onChange={(e) => setDescricao(e.target.value)} />

          <label htmlFor="servico-preco">Preço a partir de (R$)</label>
          <input id="servico-preco" type="text" inputMode="numeric" required placeholder="80,00" value={preco} onChange={(e) => setPreco(maskMoney(e.target.value))} />

          <button className="primary-button login-button" type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Adicionar serviço'}</button>
        </form>
      )}

      {company.services.length === 0 ? (
        !aberto && <div className="empty-state"><span>🛠️</span><strong>Nenhum serviço adicionado</strong><p>Toque no + para adicionar o primeiro.</p></div>
      ) : (
        <ul className="provider-services">
          {company.services.map((s) => (
            <li key={s.id}>
              <span className="service-icon">{s.icone}</span>
              <div>
                <strong>{s.nome}</strong>
                <small>A partir de {formatPrice(s.preco)}</small>
                {s.descricao && <small>{s.descricao}</small>}
              </div>
              <button type="button" aria-label={`Remover ${s.nome}`} onClick={() => pedirRemocao(s)}>×</button>
            </li>
          ))}
        </ul>
      )}

      {paraRemover && (
        <ConfirmModal
          title="Remover serviço?"
          message={<>O serviço <strong>{paraRemover.nome}</strong> deixará de ser oferecido pela sua empresa.</>}
          confirmLabel="Remover"
          loading={removendo}
          error={erroRemocao}
          onConfirm={remover}
          onCancel={() => setParaRemover(null)}
        />
      )}
    </>
  )
}
