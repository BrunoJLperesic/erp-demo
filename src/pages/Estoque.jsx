import { useState } from 'react'
import { api } from '../api.js'
import { dataHora, irPara } from '../format.js'
import { Abas, Botao, Cabecalho, Cartao, Entrada, Erro, Etiqueta, SeletorItem, Selecao, Tabela, useAcao, useCarregar } from '../ui.jsx'

const ORIGENS = { compra: 'Compra', venda: 'Venda', devolucao: 'Devolução', cancelamento: 'Cancelamento', ajuste: 'Ajuste',
  importacao: 'Importação', manual: 'Manual' }

export default function Estoque({ params }) {
  const [aba, setAba] = useState('extrato')
  return (
    <>
      <Cabecalho titulo="Movimentações de estoque" subtitulo="Toda alteração de saldo fica registrada com motivo, data e usuário." />
      <Abas ativa={aba} onTrocar={setAba} abas={[{ id: 'extrato', rotulo: 'Extrato e lançamento' },
        { id: 'sugestao', rotulo: 'Sugestão de compra' }, { id: 'reservas', rotulo: 'Reservas ativas' }]} />
      {aba === 'extrato' && <Extrato produtoInicial={params.produto_id} />}
      {aba === 'sugestao' && <Sugestao />}
      {aba === 'reservas' && <Reservas />}
    </>
  )
}

function Extrato({ produtoInicial }) {
  const [produto, setProduto] = useState(produtoInicial ? { id: Number(produtoInicial), nome: `Produto #${produtoInicial}` } : null)
  const [filtro, setFiltro] = useState({ inicio: '', fim: '', origem_tipo: '' })
  const [form, setForm] = useState({ tipo: 'entrada', quantidade: '', observacao: '' })
  const [executar, ocupado] = useAcao()
  const extrato = useCarregar(() => api.get('/estoque/extrato', { produto_id: produto?.id, ...filtro }), [produto?.id, filtro])

  async function lancar() {
    if (!produto) return
    const r = await executar(() => api.post('/estoque/movimentar', { produto_id: produto.id, tipo: form.tipo,
      quantidade: Number(form.quantidade), observacao: form.observacao || null }), 'Movimentação registrada')
    if (r !== undefined) { setForm({ ...form, quantidade: '', observacao: '' }); extrato.recarregar() }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Cartao titulo="Lançar movimentação" className="lg:col-span-1">
        <div className="space-y-3">
          <div>
            <div className="mb-1 text-xs font-medium text-stone-600">Produto</div>
            {produto
              ? <div className="flex items-center justify-between rounded-md bg-stone-50 px-3 py-2 text-sm">
                  <span>{produto.sku && <span className="font-mono text-xs text-stone-500">{produto.sku} </span>}{produto.nome}</span>
                  <Botao variante="fantasma" onClick={() => setProduto(null)}>trocar</Botao>
                </div>
              : <SeletorItem apenasProdutos aoEscolher={setProduto} />}
          </div>
          <Selecao rotulo="Tipo" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}
            opcoes={[{ valor: 'entrada', rotulo: 'Entrada' }, { valor: 'saida', rotulo: 'Saída' }, { valor: 'ajuste', rotulo: 'Ajuste de inventário' }]} />
          <Entrada rotulo={form.tipo === 'ajuste' ? 'Quantidade contada' : 'Quantidade'} type="number" min="0" value={form.quantidade}
            onChange={(e) => setForm({ ...form, quantidade: e.target.value })}
            dica={form.tipo === 'ajuste' ? 'O sistema registra a diferença para o saldo atual.' : null} />
          <Entrada rotulo="Motivo / observação" value={form.observacao} onChange={(e) => setForm({ ...form, observacao: e.target.value })} />
          <Botao variante="primario" className="w-full" disabled={!produto || form.quantidade === '' || ocupado} onClick={lancar}>Registrar</Botao>
        </div>
      </Cartao>
      <Cartao titulo={produto ? `Extrato — ${produto.nome}` : 'Extrato (todos os produtos)'} className="lg:col-span-2">
        <div className="mb-3 grid grid-cols-3 gap-2">
          <Entrada type="date" rotulo="De" value={filtro.inicio} onChange={(e) => setFiltro({ ...filtro, inicio: e.target.value })} />
          <Entrada type="date" rotulo="Até" value={filtro.fim} onChange={(e) => setFiltro({ ...filtro, fim: e.target.value })} />
          <Selecao rotulo="Origem" value={filtro.origem_tipo} vazio="Todas" onChange={(e) => setFiltro({ ...filtro, origem_tipo: e.target.value })}
            opcoes={Object.entries(ORIGENS).map(([valor, rotulo]) => ({ valor, rotulo }))} />
        </div>
        <Erro>{extrato.erro}</Erro>
        <Tabela linhas={extrato.dados} vazio="Sem movimentações no período."
          colunas={[
            { titulo: 'Data', render: (m) => dataHora(m.criado_em) },
            { titulo: 'Produto', render: (m) => <><span className="font-mono text-xs text-stone-500">{m.sku}</span> {m.nome}</> },
            { titulo: 'Origem', render: (m) => <>{ORIGENS[m.origem_tipo] || m.origem_tipo}{m.origem_id ? ` #${m.origem_id}` : ''}{m.kit_id ? <> <Etiqueta tom="azul">kit</Etiqueta></> : null}</> },
            { titulo: 'Qtd', render: (m) => <span className={m.quantidade < 0 ? 'text-red-700' : 'text-emerald-700'}>{m.quantidade > 0 ? '+' : ''}{m.quantidade}</span>, dir: true },
            { titulo: 'Saldo', campo: 'saldo_apos', dir: true },
            { titulo: 'Custo un.', campo: 'custo_unitario', dinheiro: true, dir: true },
            { titulo: 'Usuário', render: (m) => <span className="text-xs text-stone-500">{m.usuario || '—'}</span> },
            { titulo: 'Obs.', render: (m) => <span className="text-xs text-stone-500">{m.observacao || ''}</span> },
          ]} />
      </Cartao>
    </div>
  )
}

function Sugestao() {
  const lista = useCarregar(() => api.get('/estoque/sugestao-compra'))
  return (
    <Cartao titulo="Abaixo do mínimo ou negativos" acoes={<Botao variante="primario" onClick={() => irPara('compras', { sugestao: 1 })}>Criar pedido com estes itens</Botao>}>
      <Erro>{lista.erro}</Erro>
      <Tabela linhas={lista.dados} chave="produto_id" vazio="Tudo certo: nenhum produto abaixo do mínimo."
        colunas={[
          { titulo: 'SKU', render: (s) => <span className="font-mono text-xs">{s.sku}</span> },
          { titulo: 'Produto', campo: 'nome' },
          { titulo: 'Disponível', render: (s) => <span className={s.disponivel < 0 ? 'font-semibold text-red-700' : ''}>{s.disponivel}</span>, dir: true },
          { titulo: 'Mínimo', campo: 'estoque_minimo', dir: true },
          { titulo: 'Sugerido', campo: 'sugerido', dir: true, classe: 'font-semibold' },
          { titulo: 'Custo atual', campo: 'custo_atual', dinheiro: true, dir: true },
          { titulo: 'Fornecedor', render: (s) => s.fornecedor || <span className="text-stone-400">—</span> },
        ]} />
    </Cartao>
  )
}

function Reservas() {
  const lista = useCarregar(() => api.get('/estoque/reservas'))
  return (
    <Cartao titulo="Orçamentos enviados segurando estoque (mais antigos primeiro)">
      <p className="mb-3 text-sm text-stone-500">Orçamentos não têm validade: cancele os esquecidos para liberar o estoque publicado no Mercado Livre.</p>
      <Erro>{lista.erro}</Erro>
      <Tabela linhas={lista.dados} chave="reserva_id" aoClicar={(r) => irPara('orcamentos', { id: r.orcamento_id })} vazio="Nenhuma reserva ativa."
        colunas={[
          { titulo: 'Orçamento', render: (r) => `#${r.orcamento_id}` },
          { titulo: 'Enviado em', render: (r) => dataHora(r.enviado_em) },
          { titulo: 'Cliente', render: (r) => r.cliente || '—' },
          { titulo: 'Produto', render: (r) => <><span className="font-mono text-xs text-stone-500">{r.sku}</span> {r.nome}</> },
          { titulo: 'Qtd', campo: 'quantidade', dir: true },
        ]} />
    </Cartao>
  )
}
