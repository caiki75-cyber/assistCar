'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

/** Encerra a sessão no servidor e só então vai para a tela de login. */
export default function LogoutButton({ className, label, onLogout }: {
  className: string
  label: string
  onLogout: () => void
}) {
  const router = useRouter()
  const [saindo, setSaindo] = useState(false)
  const [falhou, setFalhou] = useState(false)

  async function sair() {
    setSaindo(true)
    setFalhou(false)
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' })
      if (!res.ok) throw new Error()
      onLogout()
      router.push('/login')
    } catch {
      setFalhou(true)
      setSaindo(false)
    }
  }

  return (
    <button type="button" className={className} onClick={sair} disabled={saindo}>
      {saindo ? 'Saindo…' : falhou ? 'Falha ao sair. Tentar de novo' : label}
    </button>
  )
}
