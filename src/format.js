export const num = (v) => (v === null || v === undefined || v === '' ? 0 : Number(v))

export const brl = (v) => num(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const pct = (v, casas = 1) =>
  `${num(v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`

export const data = (v) => (v ? new Date(v.length === 10 ? `${v}T12:00:00` : v).toLocaleDateString('pt-BR') : '—')

export const dataHora = (v) => (v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—')

export function hojeISO(deslocamentoDias = 0) {
  const d = new Date()
  d.setDate(d.getDate() + deslocamentoDias)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

export function escHtml(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export const linkWhatsapp = (telefone, texto) => {
  const digitos = String(telefone || '').replace(/\D/g, '')
  return digitos ? `https://wa.me/${digitos}${texto ? `?text=${encodeURIComponent(texto)}` : ''}` : null
}

export const urlExternaSegura = (v) => (typeof v === 'string' && /^https?:\/\/[^\s]+$/i.test(v.trim()) ? v.trim() : null)

export const FAIXA_MARGEM = {
  prejuizo: { rotulo: 'Prejuízo', tom: 'vermelho' },
  abaixo_minimo: { rotulo: 'Abaixo do mínimo', tom: 'vermelho' },
  apertada: { rotulo: 'Apertada', tom: 'amarelo' },
  saudavel: { rotulo: 'Saudável', tom: 'verde' },
}

export const FAIXA_CLIENTE = {
  ouro: { rotulo: 'Ouro', tom: 'ouro' },
  prata: { rotulo: 'Prata', tom: 'prata' },
  bronze: { rotulo: 'Bronze', tom: 'bronze' },
}

export const STATUS = {
  rascunho: ['Rascunho', 'cinza'], enviado: ['Enviado', 'azul'], aprovado: ['Aprovado', 'verde'],
  cancelado: ['Cancelado', 'cinza'], cancelada: ['Cancelada', 'cinza'], confirmada: ['Confirmada', 'verde'],
  devolvida: ['Devolvida', 'amarelo'], devolvida_parcial: ['Devolução parcial', 'amarelo'],
  orcado: ['Orçado', 'cinza'], pedido_feito: ['Pedido feito', 'azul'], em_transito: ['Em trânsito', 'amarelo'],
  recebido: ['Recebido', 'verde'], pendente: ['Pendente', 'amarelo'], pago: ['Pago', 'verde'],
  ok: ['OK', 'verde'], erro: ['Erro', 'vermelho'], resolvido: ['Resolvido', 'cinza'],
}

export function irPara(pagina, params) {
  window.location.hash = `/${pagina}${params ? `?${new URLSearchParams(params)}` : ''}`
}
