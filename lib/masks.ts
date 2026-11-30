/**
 * Máscaras e validações de campos brasileiros.
 *
 * Usado no frontend (máscara enquanto digita) e no backend (validação).
 * Não importa nada, para funcionar nos dois lados.
 */

export const onlyDigits = (value: string) => value.replace(/\D/g, '')

// Encaixa os caracteres no formato, onde cada "#" é uma posição.
// Os separadores só aparecem quando há caractere depois deles (o backspace funciona).
function format(chars: string, pattern: string): string {
  let out = ''
  let i = 0
  for (const p of pattern) {
    if (i >= chars.length) break
    out += p === '#' ? chars[i++] : p
  }
  return out
}

// ---------------------------------------------------------------------------
// Telefone: (11) 91234-5678 (celular) ou (11) 3123-4567 (fixo)
// ---------------------------------------------------------------------------

export const PHONE_REGEX = /^\([1-9]{2}\) (9\d{4}|[2-5]\d{3})-\d{4}$/

export function maskPhone(value: string): string {
  const digits = onlyDigits(value).slice(0, 11)
  return format(digits, digits.length > 10 ? '(##) #####-####' : '(##) ####-####')
}

export const isValidPhone = (value: string) => PHONE_REGEX.test(value)

// ---------------------------------------------------------------------------
// CPF: 123.456.789-09
// CNPJ: 12.345.678/0001-95 (aceita o formato alfanumérico, ex.: 12.ABC.345/01DE-35)
// ---------------------------------------------------------------------------

export const CPF_REGEX = /^(\d{3}\.\d{3}\.\d{3}-\d{2}|\d{11})$/
export const CNPJ_REGEX = /^([A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{3}\/[A-Z0-9]{4}-\d{2}|[A-Z0-9]{12}\d{2})$/

/** Remove a pontuação, deixando só letras e números. */
export const cleanDocument = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '')

export function maskDocument(value: string): string {
  const chars = cleanDocument(value).slice(0, 14)
  const isCnpj = chars.length > 11 || /[A-Z]/.test(chars)
  if (!isCnpj) return format(chars, '###.###.###-##')
  // Os 2 dígitos verificadores do CNPJ são sempre numéricos
  return format(chars.slice(0, 12) + onlyDigits(chars.slice(12)), '##.###.###/####-##')
}

// Dígito verificador (módulo 11). O valor de cada caractere é o código ASCII - 48.
function checkDigit(chars: string, weights: number[]): number {
  const sum = weights.reduce((acc, weight, i) => acc + (chars.charCodeAt(i) - 48) * weight, 0)
  const rest = sum % 11
  return rest < 2 ? 0 : 11 - rest
}

function hasValidDigits(chars: string, first: number[], second: number[]): boolean {
  if (/^(.)\1+$/.test(chars)) return false // ex.: 111.111.111-11
  const n = first.length
  return checkDigit(chars, first) === Number(chars[n]) && checkDigit(chars, second) === Number(chars[n + 1])
}

export function isValidCPF(value: string): boolean {
  if (!CPF_REGEX.test(value)) return false
  return hasValidDigits(cleanDocument(value), [10, 9, 8, 7, 6, 5, 4, 3, 2], [11, 10, 9, 8, 7, 6, 5, 4, 3, 2])
}

export function isValidCNPJ(value: string): boolean {
  if (!CNPJ_REGEX.test(value)) return false
  return hasValidDigits(
    cleanDocument(value),
    [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
    [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  )
}

export const isValidDocument = (value: string) => isValidCPF(value) || isValidCNPJ(value)

// ---------------------------------------------------------------------------
// Veículo: placa antiga (ABC-1234) ou Mercosul (ABC1D23) e ano
// ---------------------------------------------------------------------------

export const PLATE_REGEX = /^[A-Z]{3}(-\d{4}|\d[A-Z]\d{2})$/

export function maskPlate(value: string): string {
  const chars = cleanDocument(value).slice(0, 7)
  // Hífen apenas no formato antigo (5º caractere numérico)
  return /^[A-Z]{3}\d{2}/.test(chars) ? format(chars, '###-####') : chars
}

export const isValidPlate = (value: string) => PLATE_REGEX.test(value)

export const maskYear = (value: string) => onlyDigits(value).slice(0, 4)

export function isValidYear(value: string): boolean {
  return /^(19|20)\d{2}$/.test(value) && Number(value) <= new Date().getFullYear() + 1
}

// ---------------------------------------------------------------------------
// Dinheiro: os dígitos digitados são centavos (8000 -> 80,00)
// ---------------------------------------------------------------------------

export function maskMoney(value: string): string {
  const digits = onlyDigits(value).slice(0, 9)
  if (!digits) return ''
  return (Number(digits) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 })
}
