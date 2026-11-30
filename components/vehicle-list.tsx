'use client'

import { useState } from 'react'
import ConfirmModal from '@/components/confirm-modal'
import { useVehicles, type NewVehicle, type Vehicle } from '@/components/use-vehicles'
import { isValidPlate, isValidYear, maskPlate, maskYear } from '@/lib/masks'

const EMPTY: NewVehicle = { marca: '', modelo: '', ano: '', placa: '', cor: '' }

const message = (e: unknown) => (e instanceof Error ? e.message : 'Erro de conexão. Tente novamente.')

/** Lista de veículos, com o botão + para adicionar e × para excluir. */
export default function VehicleList() {
  const { veiculos, loading, erro, adicionar, remover } = useVehicles()
  const [aberto, setAberto] = useState(false)
  const [form, setForm] = useState<NewVehicle>(EMPTY)
  const [salvando, setSalvando] = useState(false)
  const [erroForm, setErroForm] = useState('')
  // Veículo aguardando confirmação no modal (null = modal fechado)
  const [paraRemover, setParaRemover] = useState<Vehicle | null>(null)
  const [removendo, setRemovendo] = useState(false)
  const [erroRemocao, setErroRemocao] = useState('')

  const campo = (nome: keyof NewVehicle, mascara?: (v: string) => string) => ({
    id: nome,
    name: nome,
    required: true,
    value: form[nome],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const valor = mascara ? mascara(e.target.value) : e.target.value
      setForm((atual) => ({ ...atual, [nome]: valor }))
    },
  })

  function fechar() {
    setForm(EMPTY)
    setErroForm('')
    setAberto(false)
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!isValidYear(form.ano)) {
      setErroForm('Ano inválido. Informe 4 dígitos, ex.: 2020.')
      return
    }
    if (!isValidPlate(form.placa)) {
      setErroForm('Placa inválida. Use ABC-1234 ou ABC1D23.')
      return
    }
    setErroForm('')
    setSalvando(true)
    try {
      await adicionar(form)
      fechar()
    } catch (err) {
      setErroForm(message(err))
    } finally {
      setSalvando(false)
    }
  }

  async function confirmarRemocao() {
    if (!paraRemover) return
    setErroRemocao('')
    setRemovendo(true)
    try {
      await remover(paraRemover.id)
      setParaRemover(null)
    } catch (err) {
      setErroRemocao(message(err))
    } finally {
      setRemovendo(false)
    }
  }

  if (loading) {
    return <div className="empty-state"><span>⏳</span><strong>Carregando veículos…</strong></div>
  }
  if (erro) {
    return <div className="login-feedback error"><span>✕</span><p>{erro}</p></div>
  }

  return (
    <>
      <div className="section-heading">
        <h2>Meus veículos</h2>
        <button className="add-service" type="button" aria-label={aberto ? 'Fechar' : 'Adicionar veículo'} onClick={() => (aberto ? fechar() : setAberto(true))}>
          {aberto ? '×' : '+'}
        </button>
      </div>

      {aberto && (
        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="marca">Marca</label>
          <input {...campo('marca')} maxLength={60} placeholder="Ex.: Fiat" />

          <label htmlFor="modelo">Modelo</label>
          <input {...campo('modelo')} maxLength={60} placeholder="Ex.: Uno" />

          <label htmlFor="ano">Ano</label>
          <input {...campo('ano', maskYear)} inputMode="numeric" maxLength={4} placeholder="Ex.: 2020" />

          <label htmlFor="placa">Placa</label>
          <input {...campo('placa', maskPlate)} maxLength={8} placeholder="ABC1D23" />

          <label htmlFor="cor">Cor</label>
          <input {...campo('cor')} maxLength={60} placeholder="Ex.: Prata" />

          {erroForm && <div className="login-feedback error"><span>✕</span><p>{erroForm}</p></div>}

          <button className="primary-button login-button" type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Cadastrar veículo'}</button>
        </form>
      )}

      {veiculos.length === 0 ? (
        !aberto && <div className="empty-state"><span>🚗</span><strong>Nenhum veículo cadastrado</strong><p>Toque no + para adicionar o primeiro.</p></div>
      ) : (
        <ul className="provider-services">
          {veiculos.map((v) => (
            <li key={v.id}>
              <span className="service-icon">🚗</span>
              <div>
                <strong>{v.marca} {v.modelo}</strong>
                <small>{v.placa} · {v.ano} · {v.cor}</small>
              </div>
              <button type="button" aria-label={`Excluir ${v.marca} ${v.modelo}`} onClick={() => { setErroRemocao(''); setParaRemover(v) }}>×</button>
            </li>
          ))}
        </ul>
      )}

      {paraRemover && (
        <ConfirmModal
          title="Excluir veículo?"
          message={<>O veículo <strong>{paraRemover.marca} {paraRemover.modelo} ({paraRemover.placa})</strong> será excluído.</>}
          confirmLabel="Excluir"
          loadingLabel="Excluindo…"
          loading={removendo}
          error={erroRemocao}
          onConfirm={confirmarRemocao}
          onCancel={() => setParaRemover(null)}
        />
      )}
    </>
  )
}
