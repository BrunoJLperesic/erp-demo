import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api.js'
import { brl, dataHora, irPara } from '../format.js'
import { Etiqueta } from '../ui.jsx'

function rotuloCanal(notif) {
  if (notif?.codigo_canal === 'whatsapp') return { texto: 'WhatsApp', tom: 'verde' }
  if (notif?.codigo_canal === 'ml_premium') return { texto: 'ML Premium', tom: 'azul' }
  return { texto: 'Mercado Livre', tom: 'azul' }
}

function IconeSino({ className = 'size-5' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  )
}

function IconeSacola({ className = 'size-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  )
}

export default function NotificacoesVendas() {
  const [dados, setDados] = useState({ nao_lidas: 0, itens: [] })
  const [aberto, setAberto] = useState(false)
  const [simulando, setSimulando] = useState(false)
  const [toasts, setToasts] = useState([])
  const caixaRef = useRef(null)
  const timersRef = useRef(new Map())

  const carregar = useCallback(async () => {
    try {
      const r = await api.get('/notificacoes')
      if (r) setDados(r)
    } catch {
      /* mantém estado atual */
    }
  }, [])

  const removerToast = useCallback((id) => {
    const t = timersRef.current.get(id)
    if (t) {
      clearTimeout(t)
      timersRef.current.delete(id)
    }
    setToasts((lista) => lista.filter((x) => x._tid !== id))
  }, [])

  useEffect(() => {
    carregar()
    const aoAtualizar = () => carregar()
    const aoNovaVenda = (e) => {
      const notif = e.detail
      carregar()
      if (!notif) return
      const tid = `${notif.id}-${Date.now()}`
      setToasts((atual) => [{ ...notif, _tid: tid }, ...atual].slice(0, 2))
      const timer = setTimeout(() => removerToast(tid), 7000)
      timersRef.current.set(tid, timer)
    }
    const aoMudarRota = () => setAberto(false)
    window.addEventListener('erp:dados-atualizados', aoAtualizar)
    window.addEventListener('erp:nova-venda', aoNovaVenda)
    window.addEventListener('hashchange', aoMudarRota)
    const mapaTimers = timersRef.current
    return () => {
      window.removeEventListener('erp:dados-atualizados', aoAtualizar)
      window.removeEventListener('erp:nova-venda', aoNovaVenda)
      window.removeEventListener('hashchange', aoMudarRota)
      mapaTimers.forEach((t) => clearTimeout(t))
      mapaTimers.clear()
    }
  }, [carregar, removerToast])

  // Disparo automático único na sessão para demonstrar notificações ao vivo na apresentação
  useEffect(() => {
    try {
      if (sessionStorage.getItem('erp_demo_auto_venda')) return undefined
    } catch {
      return undefined
    }
    const timer = setTimeout(() => {
      try { sessionStorage.setItem('erp_demo_auto_venda', '1') } catch { /* ignora */ }
      api.post('/vendas/simular').catch(() => {})
    }, 4500)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!aberto) return undefined
    const aoClicarFora = (e) => {
      if (caixaRef.current && !caixaRef.current.contains(e.target)) setAberto(false)
    }
    document.addEventListener('mousedown', aoClicarFora)
    return () => document.removeEventListener('mousedown', aoClicarFora)
  }, [aberto])

  async function simularVenda() {
    setSimulando(true)
    try {
      await api.post('/vendas/simular')
    } finally {
      setSimulando(false)
    }
  }

  async function abrirVenda(notif, tid = null) {
    if (tid) removerToast(tid)
    setAberto(false)
    if (!notif.lida) {
      try {
        await api.post(`/notificacoes/${notif.id}/ler`)
        await carregar()
      } catch {
        /* navega mesmo assim */
      }
    }
    irPara('vendas', { id: notif.venda_id })
  }

  async function marcarTodas() {
    try {
      await api.post('/notificacoes/ler-todas')
      await carregar()
    } catch {
      /* ignora */
    }
  }

  return (
    <>
      <div className="relative flex items-center gap-2" ref={caixaRef}>
        <button
          type="button"
          onClick={simularVenda}
          disabled={simulando}
          title="Simular chegada de um novo pedido para testar notificações"
          className="inline-flex items-center gap-1.5 rounded-md border border-marca-200 bg-marca-50 px-2.5 py-1.5 text-xs font-semibold text-marca-700 transition hover:bg-marca-100 disabled:opacity-60"
        >
          <span aria-hidden="true">⚡</span>
          <span>{simulando ? 'Simulando…' : 'Simular venda'}</span>
        </button>

        <button
          type="button"
          onClick={() => setAberto((v) => !v)}
          aria-label={`Notificações de vendas (${dados.nao_lidas} não lidas)`}
          className={`relative inline-flex size-9 items-center justify-center rounded-md border transition ${
            aberto ? 'border-marca-500 bg-marca-50 text-marca-700' : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50 hover:text-tinta'
          }`}
        >
          <IconeSino />
          {dados.nao_lidas > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex min-w-5 items-center justify-center rounded-full bg-marca-600 px-1 py-0.5 text-[10px] font-bold leading-none text-white shadow ring-2 ring-white animate-pulse">
              {dados.nao_lidas > 99 ? '99+' : dados.nao_lidas}
            </span>
          )}
        </button>

        {aberto && (
          <div className="absolute right-0 top-11 z-40 w-88 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-stone-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50/70 px-4 py-2.5">
              <div className="text-sm font-semibold text-tinta">Notificações de vendas</div>
              {dados.nao_lidas > 0 && (
                <button type="button" onClick={marcarTodas} className="text-xs font-medium text-marca-700 hover:underline">
                  Marcar todas como lidas
                </button>
              )}
            </div>
            <div className="max-h-96 divide-y divide-stone-100 overflow-y-auto">
              {dados.itens.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-stone-500">Nenhuma venda notificada ainda.</div>
              ) : (
                dados.itens.map((n) => {
                  const canal = rotuloCanal(n)
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => abrirVenda(n)}
                      className={`block w-full px-4 py-3 text-left transition hover:bg-stone-50 ${!n.lida ? 'bg-marca-50/60' : 'bg-white'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!n.lida && <span className="size-2 shrink-0 rounded-full bg-marca-600" aria-hidden="true" />}
                          <span className="text-xs font-semibold text-tinta">Venda #{n.venda_id}</span>
                          <Etiqueta tom={canal.tom}>{canal.texto}</Etiqueta>
                        </div>
                        <span className="num whitespace-nowrap text-xs font-semibold text-tinta">{brl(n.valor_bruto)}</span>
                      </div>
                      <div className="mt-1 truncate text-xs text-stone-700">{n.resumo}</div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-stone-500">
                        <span className="truncate">{n.cliente}</span>
                        <span className="num whitespace-nowrap font-medium text-emerald-700">+{brl(n.margem_rs)}</span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-stone-400">{dataHora(n.criado_em)}</div>
                    </button>
                  )
                })
              )}
            </div>
          </div>
        )}
      </div>

      {toasts.length > 0 && (
        <div className="fixed right-4 top-16 z-50 flex w-88 max-w-[calc(100vw-2rem)] flex-col gap-2.5">
          {toasts.map((t) => {
            const canal = rotuloCanal(t)
            return (
              <div
                key={t._tid}
                className="rounded-xl border border-marca-500/40 bg-white p-3.5 shadow-2xl ring-1 ring-black/5"
                role="status"
                aria-live="polite"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-marca-50 text-marca-600 ring-1 ring-marca-100">
                      <IconeSacola />
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-tinta">Nova venda recebida!</span>
                        <Etiqueta tom={canal.tom}>{canal.texto}</Etiqueta>
                      </div>
                      <div className="text-[11px] text-stone-500">Venda #{t.venda_id} · {t.cliente}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removerToast(t._tid)}
                    className="rounded px-1 text-lg leading-none text-stone-400 hover:text-stone-700"
                    aria-label="Dispensar notificação"
                  >
                    ×
                  </button>
                </div>
                <div className="mt-2 truncate text-xs text-stone-700">{t.resumo}</div>
                <div className="mt-2.5 flex items-center justify-between border-t border-stone-100 pt-2">
                  <div className="text-xs">
                    <span className="num text-sm font-bold text-tinta">{brl(t.valor_bruto)}</span>
                    <span className="num ml-2 font-medium text-emerald-700">lucro {brl(t.margem_rs)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => abrirVenda(t, t._tid)}
                    className="text-xs font-semibold text-marca-700 hover:underline"
                  >
                    Ver venda →
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
