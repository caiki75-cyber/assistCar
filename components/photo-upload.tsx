'use client'

import { useRef, useState } from 'react'

const SIZE = 256
const MAX_FILE_BYTES = 10 * 1024 * 1024

// Recorta a imagem ao centro e reduz para 256x256 em JPEG, antes de enviar
async function toAvatar(file: File): Promise<string> {
  const image = await createImageBitmap(file)
  const side = Math.min(image.width, image.height)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff' // fundo para imagens com transparência
  ctx.fillRect(0, 0, SIZE, SIZE)
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE)
  image.close()
  return canvas.toDataURL('image/jpeg', 0.85)
}

/**
 * Envio e remoção da foto de perfil. Renderize o `input` retornado uma vez;
 * `open()` abre o seletor de arquivos.
 */
export function usePhotoUpload(onChange: (photo: string | null) => void) {
  const ref = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(photo: string | null) {
    const res = await fetch('/api/profile/photo', photo
      ? { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ photo }) }
      : { method: 'DELETE' })
    if (!res.ok) {
      const json = await res.json().catch(() => null)
      throw new Error(json?.error?.message ?? 'Não foi possível salvar a foto.')
    }
    onChange(photo)
  }

  async function run(task: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await task()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro de conexão. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // permite escolher o mesmo arquivo novamente
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > MAX_FILE_BYTES) {
      setError('Escolha uma imagem de até 10 MB.')
      return
    }
    run(async () => {
      const photo = await toAvatar(file).catch(() => {
        throw new Error('Formato de imagem não suportado. Use JPG ou PNG.')
      })
      await save(photo)
    })
  }

  return {
    busy,
    error,
    open: () => ref.current?.click(),
    remove: () => run(() => save(null)),
    input: <input ref={ref} type="file" accept="image/*" hidden onChange={handleFile} />,
  }
}

/** Avatar clicável, que mostra a foto ou o símbolo padrão. */
export function AvatarUpload({ photo, fallback, upload }: {
  photo?: string | null
  fallback: string
  upload: ReturnType<typeof usePhotoUpload>
}) {
  return (
    <div className="avatar-upload">
      <button type="button" className="avatar-button" onClick={upload.open} disabled={upload.busy} aria-label={photo ? 'Alterar foto' : 'Adicionar foto'}>
        <span className="profile-avatar">
          {upload.busy ? '⏳' : photo
            // A foto é um data URL pequeno, não precisa do next/image
            ? <img src={photo} alt="Sua foto" />
            : fallback}
        </span>
        <span className="avatar-badge" aria-hidden="true">📷</span>
      </button>
      {photo && <button type="button" className="avatar-remove" onClick={upload.remove} disabled={upload.busy}>Remover</button>}
    </div>
  )
}
