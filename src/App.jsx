import { useEffect, useState } from 'react'
import { api, definirToken, resetarDemo, temToken } from './api.js'
import { Botao, Entrada, Erro, ProvedorAvisos } from './ui.jsx'
import Painel from './pages/Painel.jsx'
import Produtos from './pages/Produtos.jsx'
import Kits from './pages/Kits.jsx'
import Estoque from './pages/Estoque.jsx'
import Compras from './pages/Compras.jsx'
import Contatos from './pages/Contatos.jsx'
import Orcamentos from './pages/Orcamentos.jsx'
import Vendas from './pages/Vendas.jsx'
import Clientes from './pages/Clientes.jsx'
import Precificacao from './pages/Precificacao.jsx'
import Financeiro from './pages/Financeiro.jsx'
import MercadoLivre from './pages/MercadoLivre.jsx'
import Importacao from './pages/Importacao.jsx'
import Configuracoes from './pages/Configuracoes.jsx'

const MENU = [
  { grupo: null, itens: [['painel', 'Painel', Painel]] },
  { grupo: 'Estoque', itens: [['produtos', 'Produtos', Produtos], ['kits', 'Kits e Packs', Kits], ['estoque', 'Movimentações', Estoque],
    ['compras', 'Pedidos de compra', Compras], ['contatos', 'Fornecedores e logística', Contatos]] },
  { grupo: 'Vendas', itens: [['orcamentos', 'Orçamentos', Orcamentos], ['vendas', 'Vendas e devoluções', Vendas],
    ['clientes', 'Clientes', Clientes], ['precificacao', 'Precificação', Precificacao]] },
  { grupo: 'Financeiro', itens: [['financeiro', 'Fluxo de caixa', Financeiro]] },
  { grupo: 'Integrações', itens: [['mercado-livre', 'Mercado Livre', MercadoLivre], ['importacao', 'Importar planilhas', Importacao]] },
  { grupo: 'Sistema', itens: [['configuracoes', 'Configurações', Configuracoes]] },
]
const PAGINAS = Object.fromEntries(MENU.flatMap((g) => g.itens.map(([id, , comp]) => [id, comp])))

function lerRota() {
  const [caminho, busca] = window.location.hash.replace(/^#\/?/, '').split('?')
  return { pagina: PAGINAS[caminho] ? caminho : 'painel', params: Object.fromEntries(new URLSearchParams(busca || '')) }
}

function Login({ aoEntrar }) {
  const [email, setEmail] = useState('demo@techstore.com')
  const [senha, setSenha] = useState('demo123')
  const [erro, setErro] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  async function entrar(e) {
    e.preventDefault()
    setOcupado(true)
    setErro(null)
    try {
      const r = await api.post('/auth/login', { email, senha })
      definirToken(r.token)
      aoEntrar(r.usuario)
    } catch (err) {
      setErro(err.message)
    } finally {
      setOcupado(false)
    }
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-tinta p-4">
      <form onSubmit={entrar} className="w-full max-w-sm rounded-xl bg-white p-7 shadow-2xl">
        <div className="mb-4">
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-marca-600">Demonstração</div>
          <h1 className="text-2xl font-semibold text-tinta">TechStore ERP</h1>
        </div>
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Modo demonstração (dados salvos no navegador) — clique em <b>Entrar</b>.
        </div>
        <Erro>{erro}</Erro>
        <div className="space-y-3">
          <Entrada rotulo="E-mail" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Entrada rotulo="Senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        </div>
        <Botao variante="primario" type="submit" className="mt-5 w-full py-2" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar'}</Botao>
      </form>
    </div>
  )
}

export default function App() {
  const [usuario, setUsuario] = useState(null)
  const [verificando, setVerificando] = useState(temToken())
  const [rota, setRota] = useState(lerRota)
  const [menuAberto, setMenuAberto] = useState(false)

  useEffect(() => {
    const trocar = () => { setRota(lerRota()); setMenuAberto(false) }
    const sair = () => setUsuario(null)
    window.addEventListener('hashchange', trocar)
    window.addEventListener('erp:sair', sair)
    if (temToken()) api.get('/auth/me').then(setUsuario).catch(() => definirToken(null)).finally(() => setVerificando(false))
    return () => { window.removeEventListener('hashchange', trocar); window.removeEventListener('erp:sair', sair) }
  }, [])

  if (verificando) return null
  if (!usuario) return <ProvedorAvisos><Login aoEntrar={setUsuario} /></ProvedorAvisos>
  const Pagina = PAGINAS[rota.pagina]

  return (
    <ProvedorAvisos>
      <div className="min-h-screen lg:flex">
        <aside className={`${menuAberto ? 'block' : 'hidden'} fixed inset-y-0 left-0 z-30 w-60 overflow-y-auto bg-tinta text-stone-300 lg:static lg:block lg:shrink-0`}>
          <div className="px-5 pb-4 pt-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-marca-500">Demonstração</div>
            <div className="text-lg font-semibold text-white">TechStore ERP</div>
          </div>
          <nav className="px-3 pb-6">
            {MENU.map((g) => (
              <div key={g.grupo || 'topo'} className="mb-3">
                {g.grupo && <div className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-stone-500">{g.grupo}</div>}
                {g.itens.map(([id, nome]) => (
                  <a key={id} href={`#/${id}`}
                    className={`block rounded-md px-2 py-1.5 text-sm ${rota.pagina === id ? 'bg-white/10 font-medium text-white' : 'hover:bg-white/5 hover:text-white'}`}>
                    {nome}
                  </a>
                ))}
              </div>
            ))}
          </nav>
          <div className="border-t border-white/10 px-5 py-3 text-xs">
            <div className="truncate text-stone-400">{usuario.nome}</div>
            <div className="mt-1 flex items-center gap-3">
              <button type="button" className="text-marca-500 hover:underline" onClick={() => { definirToken(null); setUsuario(null) }}>Sair</button>
              <button
                type="button"
                className="text-stone-400 hover:text-white hover:underline"
                onClick={() => {
                  if (window.confirm('Restaurar os dados iniciais da demonstração?')) {
                    resetarDemo()
                    window.location.reload()
                  }
                }}
              >
                Resetar dados
              </button>
            </div>
          </div>
        </aside>
        <main className="min-w-0 flex-1">
          <div className="flex items-center gap-3 border-b border-stone-200 bg-white px-4 py-2 lg:hidden">
            <Botao variante="fantasma" onClick={() => setMenuAberto((v) => !v)}>☰ Menu</Botao>
          </div>
          <div className="mx-auto max-w-7xl p-4 lg:p-6">
            <Pagina key={rota.pagina} params={rota.params} usuario={usuario} />
          </div>
        </main>
      </div>
    </ProvedorAvisos>
  )
}
