import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { brl, data, hojeISO, linkWhatsapp, num } from '../format.js'
import { AreaTexto, Botao, Cabecalho, Cartao, Entrada, Erro, EtiquetaStatus, Marcador, Modal, SeletorItem, Selecao, Tabela, useAcao, useCarregar } from '../ui.jsx'

const NOVO = { contato_id: '', status: 'orcado', data_pedido: hojeISO(), previsao_entrega: '', valor_frete: '0', observacao: '', itens: [] }

export default function Compras({ params }) {
  const [status, setStatus] = useState('')
  const [editando, setEditando] = useState(null)
  const lista = useCarregar(() => api.get('/compras', { status }), [status])

  useEffect(() => {
    if (!params.sugestao) return
    api.get('/estoque/sugestao-compra').then((s) => setEditando({
      ...NOVO, contato_id: s.find((x) => x.fornecedor_id)?.fornecedor_id || '',
      itens: s.map((x) => ({ produto_id: x.produto_id, sku: x.sku, nome: x.nome, quantidade: x.sugerido || 1, custo_unitario: x.custo_atual })),
    }))
  }, [params.sugestao])

  return (
    <>
      <Cabecalho titulo="Pedidos de compra" subtitulo="Ao receber, o estoque entra sozinho e o custo é atualizado com o frete rateado.">
        <Botao onClick={async () => setEditando({ ...NOVO, itens: (await api.get('/estoque/sugestao-compra')).map((x) => ({ produto_id: x.produto_id, sku: x.sku, nome: x.nome, quantidade: x.sugerido || 1, custo_unitario: x.custo_atual })) })}>Pedido com itens abaixo do mínimo</Botao>
        <Botao variante="primario" onClick={() => setEditando({ ...NOVO })}>Novo pedido</Botao>
      </Cabecalho>
      <Cartao>
        <Selecao className="mb-3 w-56" value={status} onChange={(e) => setStatus(e.target.value)} vazio="Todos os status"
          opcoes={['orcado', 'pedido_feito', 'em_transito', 'recebido', 'cancelado'].map((v) => ({ valor: v, rotulo: { orcado: 'Orçado', pedido_feito: 'Pedido feito', em_transito: 'Em trânsito', recebido: 'Recebido', cancelado: 'Cancelado' }[v] }))} />
        <Erro>{lista.erro}</Erro>
        <Tabela linhas={lista.dados} aoClicar={setEditando} vazio="Nenhum pedido."
          colunas={[
            { titulo: '#', render: (p) => p.id },
            { titulo: 'Fornecedor', campo: 'fornecedor' },
            { titulo: 'Data', render: (p) => data(p.data_pedido) },
            { titulo: 'Previsão', render: (p) => data(p.previsao_entrega) },
            { titulo: 'Itens', render: (p) => p.itens.length, dir: true },
            { titulo: 'Total', campo: 'valor_total', dinheiro: true, dir: true },
            { titulo: 'Status', render: (p) => <EtiquetaStatus status={p.status} /> },
          ]} />
      </Cartao>
      {editando && <FormPedido inicial={editando} aoFechar={() => setEditando(null)} aoSalvar={() => { setEditando(null); lista.recarregar() }} />}
    </>
  )
}

function FormPedido({ inicial, aoFechar, aoSalvar }) {
  const [p, setP] = useState({ ...NOVO, ...inicial, data_pedido: inicial.data_pedido || '', previsao_entrega: inicial.previsao_entrega || '' })
  const [receber, setReceber] = useState(null)
  const [executar, ocupado] = useAcao()
  const fornecedores = useCarregar(() => api.get('/contatos', { categoria: 'fornecedor' }))
  const fechado = ['recebido', 'cancelado'].includes(p.status) && p.id
  const campo = (n) => ({ value: p[n] ?? '', onChange: (e) => setP({ ...p, [n]: e.target.value }), disabled: Boolean(fechado) })
  const subtotal = p.itens.reduce((s, i) => s + num(i.quantidade) * num(i.custo_unitario), 0)
  const corpo = () => ({ contato_id: Number(p.contato_id), status: ['recebido', 'cancelado'].includes(p.status) ? 'orcado' : p.status,
    data_pedido: p.data_pedido || null, previsao_entrega: p.previsao_entrega || null, valor_frete: p.valor_frete || '0', observacao: p.observacao || null,
    itens: p.itens.map((i) => ({ produto_id: i.produto_id, quantidade: Number(i.quantidade), custo_unitario: String(i.custo_unitario) })) })

  async function salvar() {
    const r = await executar(() => (p.id ? api.put(`/compras/${p.id}`, corpo()) : api.post('/compras', corpo())), 'Pedido salvo')
    if (r) aoSalvar()
  }
  async function mudarStatus(status) {
    const r = await executar(() => api.post(`/compras/${p.id}/status`, { status }), 'Status atualizado')
    if (r) aoSalvar()
  }
  async function confirmarRecebimento() {
    const r = await executar(() => api.post(`/compras/${p.id}/receber`, { ...receber, primeiro_vencimento: receber.primeiro_vencimento || null,
      parcelas: Number(receber.parcelas), intervalo_dias: Number(receber.intervalo_dias) }), 'Recebido: estoque e custos atualizados')
    if (r) aoSalvar()
  }
  const fornecedor = (fornecedores.dados || []).find((f) => f.id === Number(p.contato_id))
  const textoWhats = `Olá! Gostaria de cotar/pedir:\n${p.itens.map((i) => `• ${i.quantidade}× ${i.sku} ${i.nome}`).join('\n')}`

  return (
    <Modal aberto titulo={p.id ? `Pedido de compra #${p.id}` : 'Novo pedido de compra'} aoFechar={aoFechar} largura="max-w-4xl"
      rodape={<>
        {fornecedor?.telefone_whatsapp && <a className="mr-auto rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white" target="_blank" rel="noreferrer" href={linkWhatsapp(fornecedor.telefone_whatsapp, textoWhats)}>Enviar lista no WhatsApp</a>}
        {p.id && !fechado && <>
          {p.status === 'orcado' && <Botao onClick={() => mudarStatus('pedido_feito')}>Marcar pedido feito</Botao>}
          {p.status === 'pedido_feito' && <Botao onClick={() => mudarStatus('em_transito')}>Marcar em trânsito</Botao>}
          <Botao variante="perigo" onClick={() => mudarStatus('cancelado')}>Cancelar pedido</Botao>
          <Botao variante="primario" onClick={() => setReceber({ gerar_conta_pagar: true, parcelas: 1, primeiro_vencimento: hojeISO(30), intervalo_dias: 30 })}>Receber</Botao>
        </>}
        {!fechado && <Botao variante={p.id ? 'secundario' : 'primario'} disabled={ocupado} onClick={salvar}>Salvar</Botao>}
      </>}>
      {p.id && <div className="mb-3"><EtiquetaStatus status={p.status} /></div>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Selecao rotulo="Fornecedor" className="col-span-2" {...campo('contato_id')} vazio="Escolha…"
          opcoes={(fornecedores.dados || []).map((f) => ({ valor: f.id, rotulo: f.nome_fantasia }))} />
        <Entrada rotulo="Data do pedido" type="date" {...campo('data_pedido')} />
        <Entrada rotulo="Previsão de entrega" type="date" {...campo('previsao_entrega')} />
      </div>
      {!fechado && <div className="mt-4"><SeletorItem apenasProdutos placeholder="Adicionar produto ao pedido…"
        aoEscolher={(i) => !p.itens.some((x) => x.produto_id === i.id) && setP({ ...p, itens: [...p.itens, { produto_id: i.id, sku: i.sku, nome: i.nome, quantidade: 1, custo_unitario: i.custo }] })} /></div>}
      <table className="mt-3 w-full text-sm">
        <thead><tr className="border-b text-left text-xs uppercase text-stone-500"><th className="py-1">Produto</th><th className="w-24 text-right">Qtd</th><th className="w-32 text-right">Custo un.</th><th className="w-32 text-right">Com frete</th><th className="w-28 text-right">Subtotal</th><th className="w-8" /></tr></thead>
        <tbody>
          {p.itens.map((i, idx) => (
            <tr key={i.produto_id} className="border-b border-stone-100">
              <td className="py-1.5"><span className="font-mono text-xs text-stone-500">{i.sku}</span> {i.nome}</td>
              <td className="text-right"><input type="number" min="1" disabled={Boolean(fechado)} className="w-20 rounded border border-stone-300 px-2 py-1 text-right" value={i.quantidade}
                onChange={(e) => setP({ ...p, itens: p.itens.map((x, j) => (j === idx ? { ...x, quantidade: e.target.value } : x)) })} /></td>
              <td className="text-right"><input type="number" step="0.01" disabled={Boolean(fechado)} className="w-28 rounded border border-stone-300 px-2 py-1 text-right" value={i.custo_unitario}
                onChange={(e) => setP({ ...p, itens: p.itens.map((x, j) => (j === idx ? { ...x, custo_unitario: e.target.value } : x)) })} /></td>
              <td className="num text-right text-stone-500">{i.custo_com_frete ? brl(i.custo_com_frete) : '—'}</td>
              <td className="num text-right">{brl(num(i.quantidade) * num(i.custo_unitario))}</td>
              <td>{!fechado && <button type="button" className="text-stone-400 hover:text-red-600" onClick={() => setP({ ...p, itens: p.itens.filter((_, j) => j !== idx) })}>✕</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <AreaTexto rotulo="Observação" className="col-span-2" {...campo('observacao')} />
        <Entrada rotulo="Frete da compra (R$)" type="number" step="0.01" {...campo('valor_frete')} dica="Rateado no custo pelo valor de cada item" />
        <div className="self-end rounded-md bg-stone-50 px-3 py-2 text-right text-sm">
          <div className="text-stone-500">Produtos {brl(subtotal)}</div>
          <div className="num text-lg font-semibold">{brl(subtotal + num(p.valor_frete))}</div>
        </div>
      </div>
      <Modal aberto={Boolean(receber)} titulo="Receber pedido" aoFechar={() => setReceber(null)} largura="max-w-md"
        rodape={<><Botao onClick={() => setReceber(null)}>Voltar</Botao><Botao variante="primario" disabled={ocupado} onClick={confirmarRecebimento}>Confirmar recebimento</Botao></>}>
        {receber && <div className="space-y-3">
          <p className="text-sm text-stone-600">Todas as peças entram no estoque e o custo de cada uma passa a ser o desta compra, com o frete rateado.</p>
          <Marcador rotulo="Criar contas a pagar" checked={receber.gerar_conta_pagar} onChange={(e) => setReceber({ ...receber, gerar_conta_pagar: e.target.checked })} />
          {receber.gerar_conta_pagar && <div className="grid grid-cols-3 gap-2">
            <Entrada rotulo="Parcelas" type="number" min="1" value={receber.parcelas} onChange={(e) => setReceber({ ...receber, parcelas: e.target.value })} />
            <Entrada rotulo="1º vencimento" type="date" value={receber.primeiro_vencimento} onChange={(e) => setReceber({ ...receber, primeiro_vencimento: e.target.value })} />
            <Entrada rotulo="Intervalo (dias)" type="number" value={receber.intervalo_dias} onChange={(e) => setReceber({ ...receber, intervalo_dias: e.target.value })} />
          </div>}
        </div>}
      </Modal>
    </Modal>
  )
}
