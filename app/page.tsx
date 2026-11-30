'use client'

import Link from 'next/link'
import { useState, useEffect } from 'react'
import ProviderApp from '@/components/provider-app'
import LogoutButton from '@/components/logout-button'
import OrderHistory from '@/components/order-history'
import OrderTracking from '@/components/order-tracking'
import { AvatarUpload, usePhotoUpload } from '@/components/photo-upload'
import { getPosition } from '@/lib/use-live-position'
import { isValidPlate, isValidYear, maskPlate, maskYear } from '@/lib/masks'

type Screen = 'home' | 'profile' | 'history'

interface ServiceType {
  id: string
  name: string
  description: string
  icon: string
  basePrice: number
  active: boolean
}

interface LoggedUser {
  id?: string
  role?: 'USER' | 'WORKER' | 'ADMIN'
  name: string
  email: string
  phone: string
  photo?: string | null
}

const formatPrice = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)

export default function Page() {
  const [screen, setScreen] = useState<Screen>('home')
  const [user, setUser] = useState<LoggedUser | null>(null)
  // Evita mostrar a tela de cliente antes de saber quem está logado
  const [pronto, setPronto] = useState(false)
  // true = section Veículos aberta
  const [veiculos, setVeiculos] = useState(false)
  // Veículos cadastrados (compartilhado entre Veículos e Confirmar pedido)
  const [frota, setFrota] = useState<Vehicle[]>([])
  // Serviço clicado na Home; quando definido, abre a tela de confirmação
  const [servicoSelecionado, setServicoSelecionado] = useState<ServiceType | null>(null)

  // Pedido sendo acompanhado no mapa
  const [pedidoAberto, setPedidoAberto] = useState<string | null>(null)

  // Fecha as telas sobrepostas antes de navegar
  const fechar = () => { setVeiculos(false); setServicoSelecionado(null); setPedidoAberto(null) }
  const goHome = () => { fechar(); setScreen('home') }
  const goProfile = () => { fechar(); setScreen('profile') }
  const goVehicles = () => { fechar(); setVeiculos(true) }
  const goHistory = () => { fechar(); setScreen('history') }
  const goTracking = (id: string) => { fechar(); setPedidoAberto(id) }

  // O usuário logado vem do servidor (cookie httpOnly). É consultado ao abrir
  // a página e quando a janela volta ao foco (ex.: logout feito em outra aba).
  useEffect(() => {
    // Remove os dados que a versão anterior guardava no navegador
    localStorage.removeItem('assistcar:user')

    async function carregarUsuario() {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' })
        if (res.ok) setUser((await res.json()).user)
        else if (res.status === 401) setUser(null)
      } catch {
        // Falha de rede: mantém o estado atual
      } finally {
        setPronto(true)
      }
    }

    carregarUsuario()
    window.addEventListener('focus', carregarUsuario)
    return () => window.removeEventListener('focus', carregarUsuario)
  }, [])

  const setFoto = (photo: string | null) => setUser((atual) => atual && { ...atual, photo })

  // Provedor de serviço tem uma interface completamente diferente
  if (!pronto || user?.role === 'WORKER') {
    return (
      <main className="app-shell">
        <div className="phone-frame">
          {pronto && user && <ProviderApp userName={user.name} photo={user.photo} onPhotoChange={setFoto} onLogout={() => setUser(null)} />}
        </div>
        <div className="desktop-note"><span className="brand-mark small">A</span><strong>Assist<span>Car</span></strong><p>Área do provedor de serviço.</p></div>
      </main>
    )
  }

  return (
    <main className="app-shell">
      <div className="phone-frame">
        {pedidoAberto
          ? <TrackingScreen orderId={pedidoAberto} onHome={goHome} onProfile={goProfile} onVehicles={goVehicles} onHistory={goHistory} />
          : veiculos
          ? <Vehicles lista={frota} setLista={setFrota} onHistory={goHistory} onHome={goHome} onProfile={goProfile} />
          : servicoSelecionado
            ? <ConfirmOrder service={servicoSelecionado} onCreated={goTracking} onHistory={goHistory} frota={frota} onBack={() => setServicoSelecionado(null)} onVehicles={goVehicles} onHome={goHome} onProfile={goProfile} />
            : screen === 'home'
              ? <Home onHistory={goHistory} onProfile={goProfile} onVehicles={goVehicles} onSelectService={setServicoSelecionado} />
              : screen === 'history'
                ? <History onTrack={goTracking} onHome={goHome} onProfile={goProfile} onVehicles={goVehicles} />
                : <Profile user={user} onPhotoChange={setFoto} onLogout={() => setUser(null)} onHistory={goHistory} onHome={goHome} onVehicles={goVehicles} />}
      </div>
      <div className="desktop-note"><span className="brand-mark small">A</span><strong>Assist<span>Car</span></strong><p>Assistência veicular quando você mais precisa.</p></div>
    </main>
  )
}

function Header({ back, onBack, onProfile }: { back?: boolean; onBack?: () => void; onProfile?: () => void }) {
  return (
    <header className="app-header">
      {back
        ? <button className="back-button" onClick={onBack} aria-label="Voltar">‹</button>
        : <div className="brand"><span className="brand-mark">A</span><strong>Assist<span>Car</span></strong></div>}
      {!back && <button className="profile-button" onClick={onProfile} aria-label="Abrir perfil">♙</button>}
    </header>
  )
}

function Home({ onProfile, onVehicles, onHistory, onSelectService }: { onHistory: () => void; onProfile: () => void; onVehicles: () => void; onSelectService: (s: ServiceType) => void }) {
  const [services, setServices] = useState<ServiceType[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/service-types')
      .then((res) => res.json())
      .then((json) => {
        setServices(json.data ?? [])
      })
      .catch(() => setServices([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <section className="screen home-screen">
      <Header onProfile={onProfile} />
      <div className="welcome">
        <p className="eyebrow">Assistência veicular</p>
        <h1>Como podemos<br />ajudar?</h1>
        <p className="muted">Estamos prontos para cuidar do seu caminho.</p>
      </div>
      <div className="section-heading"><h2>Serviços</h2></div>
      {loading ? (
        <div className="empty-state">
          <span>⏳</span>
          <strong>Carregando serviços...</strong>
        </div>
      ) : services.length === 0 ? (
        <div className="empty-state">
          <span>⚙</span>
          <strong>Nenhum serviço disponível</strong>
          <p>Os serviços cadastrados aparecerão aqui.</p>
        </div>
      ) : (
        <div className="service-grid">
          {services.map((s) => (
            <button key={s.id} className="service-card" onClick={() => onSelectService(s)}>
              <span className="service-icon">{s.icon}</span>
              <strong>{s.name}</strong>
              <small>A partir de {formatPrice(s.basePrice)}</small>
            </button>
          ))}
        </div>
      )}
      <Nav active="home" onProfile={onProfile} onHome={() => { }} onVehicles={onVehicles} onHistory={onHistory} />
    </section>
  )
}

function Profile({ user, onPhotoChange, onLogout, onHome, onVehicles, onHistory }: {
  onPhotoChange: (photo: string | null) => void
  onHistory: () => void
  user: LoggedUser | null
  onLogout: () => void
  onHome: () => void
  onVehicles: () => void
}) {
  const upload = usePhotoUpload(onPhotoChange)

  return (
    <section className="screen profile-screen">
      <Header back onBack={onHome} />
      <div className="profile-heading">
        {user
          ? <AvatarUpload photo={user.photo} fallback="♙" upload={upload} />
          : <span className="profile-avatar">♙</span>}
        {upload.input}
        <div><p className="eyebrow">Minha conta</p><h1>{user?.name ?? 'Perfil'}</h1><p className="muted">{user?.email ?? 'Dados não carregados'}</p></div>
      </div>
      {upload.error && <div className="login-feedback error"><span>✕</span><p>{upload.error}</p></div>}
      <div className="profile-card">
        <div className="profile-card-title"><span>♙</span><div><strong>Dados pessoais</strong><small>Informações da sua conta</small></div></div>
        {user ? (
          <div className="profile-data">
            <p><small>Nome</small><br /><strong>{user.name}</strong></p>
            <p><small>E-mail</small><br /><strong>{user.email}</strong></p>
            <p><small>Telefone</small><br /><strong>{user.phone}</strong></p>
          </div>
        ) : (
          <div className="empty-state compact-empty"><strong>Nenhum dado disponível</strong><p>Faça login para ver os dados da sua conta.</p></div>
        )}
      </div>
      <div className="profile-field"><label>Veículo principal</label><div className="empty-field">Nenhum veículo cadastrado</div></div>
      <div className="profile-menu">
        <button><span>⌖</span><strong>Endereços salvos</strong><b>›</b></button>
        <button><span>▤</span><strong>Formas de pagamento</strong><b>›</b></button>
        <button><span>?</span><strong>Ajuda e suporte</strong><b>›</b></button>
      </div>
      {user
        ? <LogoutButton className="logout-button" label="Sair da conta" onLogout={onLogout} />
        : <Link className="logout-button" href="/login">Entrar na conta</Link>}
      <Nav active="profile" onHome={onHome} onProfile={() => { }} onVehicles={onVehicles} onHistory={onHistory} />
    </section>
  )
}

interface Vehicle {
  marca: string
  modelo: string
  ano: string
  placa: string
  cor: string
}

function Vehicles({ lista, setLista, onHome, onProfile, onHistory }: {
  onHistory: () => void
  lista: Vehicle[]
  setLista: React.Dispatch<React.SetStateAction<Vehicle[]>>
  onHome: () => void
  onProfile: () => void
}) {
  const [marca, setMarca] = useState('')
  const [modelo, setModelo] = useState('')
  const [ano, setAno] = useState('')
  const [placa, setPlaca] = useState('')
  const [cor, setCor] = useState('')
  const [erro, setErro] = useState('')

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!isValidYear(ano)) {
      setErro('Ano inválido. Informe 4 dígitos, ex.: 2020.')
      return
    }
    if (!isValidPlate(placa)) {
      setErro('Placa inválida. Use ABC-1234 ou ABC1D23.')
      return
    }
    setErro('')
    setLista((prev) => [...prev, { marca, modelo, ano, placa, cor }])
    setMarca(''); setModelo(''); setAno(''); setPlaca(''); setCor('')
  }

  return (
    <section className="screen profile-screen">
      <Header back onBack={onHome} />
      <div className="profile-heading">
        <span className="profile-avatar">▣</span>
        <div><p className="eyebrow">Minha garagem</p><h1>Veículos</h1><p className="muted">Cadastre os dados básicos do seu veículo</p></div>
      </div>

      <form className="login-form" onSubmit={handleSubmit}>
        <label htmlFor="marca">Marca</label>
        <input id="marca" name="marca" type="text" placeholder="Ex.: Fiat" required value={marca} onChange={(e) => setMarca(e.target.value)} />

        <label htmlFor="modelo">Modelo</label>
        <input id="modelo" name="modelo" type="text" placeholder="Ex.: Uno" required value={modelo} onChange={(e) => setModelo(e.target.value)} />

        <label htmlFor="ano">Ano</label>
        <input id="ano" name="ano" type="text" inputMode="numeric" maxLength={4} placeholder="Ex.: 2020" required value={ano} onChange={(e) => setAno(maskYear(e.target.value))} />

        <label htmlFor="placa">Placa</label>
        <input id="placa" name="placa" type="text" maxLength={8} placeholder="ABC1D23" required value={placa} onChange={(e) => setPlaca(maskPlate(e.target.value))} />

        <label htmlFor="cor">Cor</label>
        <input id="cor" name="cor" type="text" placeholder="Ex.: Prata" required value={cor} onChange={(e) => setCor(e.target.value)} />

        {erro && <div className="login-feedback error"><span>✕</span><p>{erro}</p></div>}

        <button className="primary-button login-button" type="submit">Cadastrar veículo</button>
      </form>

      <div className="profile-field">
        <label>Veículos cadastrados</label>
        {lista.length === 0
          ? <div className="empty-field">Nenhum veículo cadastrado</div>
          : lista.map((v, i) => (
            <div key={i} className="empty-field">{v.marca} {v.modelo} · {v.ano} · {v.placa} · {v.cor}</div>
          ))}
      </div>
      <Nav active="vehicles" onHome={onHome} onProfile={onProfile} onVehicles={() => { }} onHistory={onHistory} />
    </section>
  )
}

function ConfirmOrder({ service, frota, onBack, onVehicles, onHome, onProfile, onHistory, onCreated }: {
  onCreated: (id: string) => void
  onHistory: () => void
  service: ServiceType
  frota: Vehicle[]
  onBack: () => void
  onVehicles: () => void
  onHome: () => void
  onProfile: () => void
}) {
  const vehicleLabel = (v: Vehicle) => `${v.marca} ${v.modelo} · ${v.placa}`
  const [veiculo, setVeiculo] = useState(frota[0] ? vehicleLabel(frota[0]) : '')
  const [endereco, setEndereco] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [semSessao, setSemSessao] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!veiculo || !endereco.trim()) {
      setErro('Informe o veículo e o endereço.')
      return
    }

    setErro('')
    setSemSessao(false)
    setEnviando(true)
    try {
      // A localização é necessária para encontrar um profissional próximo
      let posicao
      try {
        posicao = await getPosition()
      } catch (err) {
        setErro((err as Error).message)
        return
      }

      const res = await fetch('/api/historico', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceTypeId: service.id, veiculo, endereco: endereco.trim(), latitude: posicao.lat, longitude: posicao.lng }),
      })

      if (!res.ok) {
        setSemSessao(res.status === 401)
        const json = await res.json().catch(() => null)
        setErro(json?.error?.message ?? 'Não foi possível registrar o pedido.')
        return
      }

      onCreated((await res.json()).historico.id)
    } catch {
      setErro('Erro de conexão. Tente novamente.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section className="screen profile-screen">
      <Header back onBack={onBack} />
      <div className="profile-heading">
        <span className="profile-avatar">{service.icon}</span>
        <div><p className="eyebrow">Confirmar pedido</p><h1>{service.name}</h1><p className="muted">{service.description}</p></div>
      </div>

      <form className="login-form" onSubmit={handleSubmit}>
          <div className="profile-card">
            <div className="profile-card-title"><span>{service.icon}</span><div><strong>{service.name}</strong><small>A partir de {formatPrice(service.basePrice)}</small></div></div>
          </div>

          <label htmlFor="veiculo">Veículo</label>
          {frota.length === 0 ? (
            <div className="empty-field">
              Nenhum veículo cadastrado.{' '}
              <button type="button" onClick={onVehicles}>Cadastrar veículo</button>
            </div>
          ) : (
            <select id="veiculo" name="veiculo" className="empty-field" value={veiculo} onChange={(e) => setVeiculo(e.target.value)}>
              {frota.map((v, i) => (
                <option key={i} value={vehicleLabel(v)}>{vehicleLabel(v)}</option>
              ))}
            </select>
          )}

          <label htmlFor="endereco">Endereço / localização</label>
          <input id="endereco" name="endereco" type="text" placeholder="Rua, número, bairro" required value={endereco} onChange={(e) => setEndereco(e.target.value)} />

          {erro && <div className="login-feedback error"><span>✕</span><p>{erro} {semSessao && <Link href="/login">Entrar</Link>}</p></div>}

          <button className="primary-button login-button" type="submit" disabled={frota.length === 0 || enviando}>{enviando ? 'Enviando…' : `Solicitar ${service.name}`}</button>
      </form>
      <Nav active="home" onHome={onHome} onProfile={onProfile} onVehicles={onVehicles} onHistory={onHistory} />
    </section>
  )
}

function TrackingScreen({ orderId, onHome, onProfile, onVehicles, onHistory }: {
  orderId: string
  onHome: () => void
  onProfile: () => void
  onVehicles: () => void
  onHistory: () => void
}) {
  return (
    <section className="screen profile-screen">
      <Header back onBack={onHistory} />
      <div className="page-title"><p className="eyebrow">Seu pedido</p><h1>Acompanhamento</h1></div>
      <OrderTracking orderId={orderId} onClose={onHome} />
      <Nav active="history" onHome={onHome} onProfile={onProfile} onVehicles={onVehicles} onHistory={onHistory} />
    </section>
  )
}

function History({ onHome, onProfile, onVehicles, onTrack }: { onTrack: (id: string) => void; onHome: () => void; onProfile: () => void; onVehicles: () => void }) {
  return (
    <section className="screen profile-screen">
      <Header back onBack={onHome} />
      <div className="profile-heading">
        <span className="profile-avatar">◷</span>
        <div><p className="eyebrow">Meus pedidos</p><h1>Histórico</h1><p className="muted">Serviços que você solicitou</p></div>
      </div>
      <OrderHistory onTrack={onTrack} />
      <Nav active="history" onHome={onHome} onProfile={onProfile} onVehicles={onVehicles} onHistory={() => { }} />
    </section>
  )
}

function Nav({ active, onHome, onProfile, onVehicles, onHistory }: { onHistory: () => void; active: Screen | 'vehicles'; onHome: () => void; onProfile: () => void; onVehicles: () => void }) {
  return (
    <nav className="bottom-nav">
      <button className={active === 'home' ? 'active' : ''} onClick={onHome}>⌂<span>Início</span></button>
      <button className={active === 'history' ? 'active' : ''} onClick={onHistory}>◷<span>Histórico</span></button>
      <button className={active === 'vehicles' ? 'active' : ''} onClick={onVehicles}>▣<span>Veículos</span></button>
      <button className={active === 'profile' ? 'active' : ''} onClick={onProfile}>♙<span>Perfil</span></button>
    </nav>
  )
}
