import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { api } from './api.js'
import { brl, num, STATUS } from './format.js'

// ------------------------------------------------------------------ Botões e campos
const VARIANTES = {
  primario: 'bg-marca-600 text-white hover:bg-marca-700 disabled:bg-marca-600/50',
  secundario: 'bg-white text-stone-700 ring-1 ring-stone-300 hover:bg-stone-50 disabled:text-stone-400',
  perigo: 'bg-white text-red-700 ring-1 ring-red-300 hover:bg-red-50',
  fantasma: 'text-stone-600 hover:bg-stone-200/60',
}

export function Botao({ variante = 'secundario', className = '', ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed ${VARIANTES[variante]} ${className}`}
      {...props}
    />
  )
}

const CAMPO = 'w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 outline-none focus:border-marca-500 focus:ring-2 focus:ring-marca-500/20 disabled:bg-stone-100'

export function Campo({ rotulo, dica, className = '', children }) {
  return (
    <label className={`block ${className}`}>
      {rotulo && <span className="mb-1 block text-xs font-medium text-stone-600">{rotulo}</span>}
      {children}
      {dica && <span className="mt-1 block text-xs text-stone-500">{dica}</span>}
    </label>
  )
}

export function Entrada({ rotulo, dica, className, ...props }) {
  return <Campo rotulo={rotulo} dica={dica} className={className}><input className={CAMPO} {...props} /></Campo>
}

export function Selecao({ rotulo, dica, className, opcoes = [], vazio, ...props }) {
  return (
    <Campo rotulo={rotulo} dica={dica} className={className}>
      <select className={CAMPO} {...props}>
        {vazio !== undefined && <option value="">{vazio}</option>}
        {opcoes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
      </select>
    </Campo>
  )
}

export function AreaTexto({ rotulo, className, ...props }) {
  return <Campo rotulo={rotulo} className={className}><textarea className={CAMPO} rows={3} {...props} /></Campo>
}

export function Marcador({ rotulo, ...props }) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-stone-700">
      <input type="checkbox" className="size-4 accent-marca-600" {...props} />
      {rotulo}
    </label>
  )
}

// ------------------------------------------------------------------ Estrutura
export function Cabecalho({ titulo, subtitulo, children }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-tinta">{titulo}</h1>
        {subtitulo && <p className="mt-0.5 text-sm text-stone-500">{subtitulo}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

export function Cartao({ titulo, acoes, className = '', children }) {
  return (
    <section className={`rounded-lg border border-stone-200 bg-white ${className}`}>
      {(titulo || acoes) && (
        <div className="flex items-center justify-between gap-2 border-b border-stone-100 px-4 py-2.5">
          <h2 className="text-sm font-semibold text-stone-700">{titulo}</h2>
          <div className="flex gap-2">{acoes}</div>
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  )
}

export function Indicador({ rotulo, valor, detalhe, tom = 'neutro' }) {
  const cores = { neutro: 'text-tinta', vermelho: 'text-red-700', verde: 'text-emerald-700', marca: 'text-marca-700' }
  return (
    <div className="rounded-lg border border-stone-200 bg-white px-4 py-3">
      <div className="text-xs font-medium uppercase tracking-wide text-stone-500">{rotulo}</div>
      <div className={`num mt-1 text-2xl font-semibold ${cores[tom]}`}>{valor}</div>
      {detalhe && <div className="mt-0.5 text-xs text-stone-500">{detalhe}</div>}
    </div>
  )
}

const TONS = {
  cinza: 'bg-stone-100 text-stone-600 ring-stone-200', azul: 'bg-sky-50 text-sky-700 ring-sky-200',
  verde: 'bg-emerald-50 text-emerald-700 ring-emerald-200', amarelo: 'bg-amber-50 text-amber-800 ring-amber-200',
  vermelho: 'bg-red-50 text-red-700 ring-red-200', ouro: 'bg-yellow-100 text-yellow-800 ring-yellow-300',
  prata: 'bg-slate-100 text-slate-700 ring-slate-300', bronze: 'bg-orange-100 text-orange-800 ring-orange-300',
}

export function Etiqueta({ tom = 'cinza', children }) {
  return <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset ${TONS[tom]}`}>{children}</span>
}

export function EtiquetaStatus({ status }) {
  const [rotulo, tom] = STATUS[status] || [status, 'cinza']
  return <Etiqueta tom={tom}>{rotulo}</Etiqueta>
}

export function Abas({ abas, ativa, onTrocar }) {
  return (
    <div className="mb-4 flex gap-1 border-b border-stone-200">
      {abas.map((a) => (
        <button key={a.id} type="button" onClick={() => onTrocar(a.id)}
          className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${ativa === a.id ? 'border-marca-600 text-marca-700' : 'border-transparent text-stone-500 hover:text-stone-800'}`}>
          {a.rotulo}
        </button>
      ))}
    </div>
  )
}

// ------------------------------------------------------------------ Tabela
export function Tabela({ colunas, linhas, aoClicar, vazio = 'Nada por aqui ainda.', chave = 'id' }) {
  if (!linhas) return <Carregando />
  if (!linhas.length) return <div className="py-10 text-center text-sm text-stone-500">{vazio}</div>
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-stone-200 text-left text-xs uppercase tracking-wide text-stone-500">
            {colunas.map((c) => <th key={c.titulo} className={`whitespace-nowrap px-3 py-2 font-medium ${c.dir ? 'text-right' : ''}`}>{c.titulo}</th>)}
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha, i) => (
            <tr key={linha[chave] ?? i} onClick={aoClicar ? () => aoClicar(linha) : undefined}
              className={`border-b border-stone-100 last:border-0 ${aoClicar ? 'cursor-pointer hover:bg-marca-50/60' : ''}`}>
              {colunas.map((c) => (
                <td key={c.titulo} className={`px-3 py-2 ${c.dir ? 'num text-right' : ''} ${c.classe || ''}`}>
                  {c.render ? c.render(linha, i) : c.dinheiro ? brl(linha[c.campo]) : linha[c.campo] ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export const Carregando = () => <div className="py-10 text-center text-sm text-stone-400">Carregando…</div>

export const Erro = ({ children }) =>
  children ? <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{children}</div> : null

// ------------------------------------------------------------------ Modal
export function Modal({ titulo, aberto, aoFechar, largura = 'max-w-2xl', rodape, children }) {
  useEffect(() => {
    if (!aberto) return undefined
    const tecla = (e) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aberto, aoFechar])
  if (!aberto) return null
  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-stone-900/40 p-4 pt-12" onMouseDown={aoFechar}>
      <div className={`w-full ${largura} rounded-lg bg-white shadow-xl`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-3">
          <h2 className="font-semibold text-tinta">{titulo}</h2>
          <button type="button" onClick={aoFechar} className="text-xl leading-none text-stone-400 hover:text-stone-700" aria-label="Fechar">×</button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
        {rodape && <div className="flex justify-end gap-2 border-t border-stone-100 px-5 py-3">{rodape}</div>}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ Avisos
const ContextoAviso = createContext(() => {})
export const useAviso = () => useContext(ContextoAviso)

export function ProvedorAvisos({ children }) {
  const [avisos, setAvisos] = useState([])
  const avisar = useCallback((texto, tipo = 'ok') => {
    const id = Math.random()
    setAvisos((a) => [...a, { id, texto, tipo }])
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tipo === 'erro' ? 7000 : 3500)
  }, [])
  return (
    <ContextoAviso.Provider value={avisar}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2">
        {avisos.map((a) => (
          <div key={a.id} className={`rounded-md px-4 py-2.5 text-sm shadow-lg ${a.tipo === 'erro' ? 'bg-red-700 text-white' : 'bg-tinta text-white'}`}>{a.texto}</div>
        ))}
      </div>
    </ContextoAviso.Provider>
  )
}

// ------------------------------------------------------------------ Dados
export function useCarregar(funcao, dependencias = []) {
  const [estado, setEstado] = useState({ dados: null, erro: null, carregando: true })
  const funcaoRef = useRef(funcao)
  funcaoRef.current = funcao
  const recarregar = useCallback(async () => {
    setEstado((e) => ({ ...e, carregando: true, erro: null }))
    try {
      const dados = await funcaoRef.current()
      setEstado({ dados, erro: null, carregando: false })
    } catch (erro) {
      setEstado({ dados: null, erro: erro.message, carregando: false })
    }
  }, [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { recarregar() }, dependencias)
  return { ...estado, recarregar }
}

/** Executa uma ação da API mostrando aviso de sucesso ou de erro. */
export function useAcao() {
  const avisar = useAviso()
  const [ocupado, setOcupado] = useState(false)
  const executar = useCallback(async (funcao, sucesso) => {
    setOcupado(true)
    try {
      const r = await funcao()
      if (sucesso) avisar(sucesso)
      return r
    } catch (erro) {
      avisar(erro.message, 'erro')
      return undefined
    } finally {
      setOcupado(false)
    }
  }, [avisar])
  return [executar, ocupado]
}

// ------------------------------------------------------------------ Seletor de produto/kit
export function SeletorItem({ aoEscolher, placeholder = 'Buscar por SKU, nome, marca ou código…', apenasProdutos = false }) {
  const [termo, setTermo] = useState('')
  const [itens, setItens] = useState([])
  const [aberto, setAberto] = useState(false)
  useEffect(() => {
    if (termo.trim().length < 1) { setItens([]); return undefined }
    const t = setTimeout(async () => {
      try {
        const r = await api.get('/itens/busca', { q: termo })
        setItens(apenasProdutos ? r.filter((i) => i.tipo === 'produto') : r)
        setAberto(true)
      } catch { setItens([]) }
    }, 250)
    return () => clearTimeout(t)
  }, [termo, apenasProdutos])
  return (
    <div className="relative">
      <input className={CAMPO} value={termo} placeholder={placeholder} onChange={(e) => setTermo(e.target.value)}
        onFocus={() => itens.length && setAberto(true)} onBlur={() => setTimeout(() => setAberto(false), 150)} />
      {aberto && itens.length > 0 && (
        <div className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-md border border-stone-200 bg-white shadow-lg">
          {itens.map((i) => (
            <button key={`${i.tipo}-${i.id}`} type="button" className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-marca-50"
              onMouseDown={() => { aoEscolher(i); setTermo(''); setItens([]); setAberto(false) }}>
              <span className="flex min-w-0 items-center gap-2">
                {i.imagem_url && (
                  <img src={i.imagem_url} alt="" className="size-7 shrink-0 rounded border border-stone-200 object-cover" />
                )}
                <span className="truncate"><span className="font-mono text-xs text-stone-500">{i.sku}</span> {i.nome} {i.tipo === 'kit' && <Etiqueta tom={i.tipo_kit === 'pack' ? 'amarelo' : 'azul'}>{i.tipo_kit === 'pack' ? 'pack' : 'kit'}</Etiqueta>}</span>
              </span>
              <span className={`num whitespace-nowrap text-xs ${num(i.disponivel) < 0 ? 'text-red-600' : 'text-stone-500'}`}>disp. {i.disponivel}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
