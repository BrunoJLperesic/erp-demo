import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { brl, dataHora, num } from '../format.js'
import { Abas, Botao, Cabecalho, Cartao, Entrada, Erro, EtiquetaStatus, Marcador, Modal, Selecao, Tabela, useAcao, useCarregar } from '../ui.jsx'
import ModalVendaManual from '../components/ModalVendaManual.jsx'

export default function Vendas({ params }) {
  const [aba, setAba] = useState('vendas')
  const [filtro, setFiltro] = useState({ canal_id: '', status: '', inicio: '', fim: '' })
  const [aberta, setAberta] = useState(params.id ? Number(params.id) : null)
  const [novaVenda, setNovaVenda] = useState(false)
  const canais = useCarregar(() => api.get('/canais'))
  const vendas = useCarregar(() => api.get('/vendas', filtro), [filtro])
  const devolucoes = useCarregar(() => (aba === 'devolucoes' ? api.get('/devolucoes') : Promise.resolve([])), [aba])
  useEffect(() => {
    if (params.id) setAberta(Number(params.id))
  }, [params.id])
  useEffect(() => {
    const recarregar = () => vendas.recarregar()
    window.addEventListener('erp:dados-atualizados', recarregar)
    return () => window.removeEventListener('erp:dados-atualizados', recarregar)
  }, [vendas.recarregar])
  const total = (vendas.dados || []).filter((v) => v.status !== 'cancelada').reduce((s, v) => s + num(v.valor_bruto), 0)
  const margem = (vendas.dados || []).filter((v) => v.status !== 'cancelada').reduce((s, v) => s + num(v.margem_rs), 0)
  return (
    <>
      <Cabecalho titulo="Vendas e devoluções" subtitulo="Vendas vêm de orçamentos aprovados, lançamentos manuais e do Mercado Livre. Custo e taxas ficam congelados em cada venda.">
        <Botao variante="primario" onClick={() => setNovaVenda(true)}>+ Lançar venda manual</Botao>
      </Cabecalho>
      <Abas ativa={aba} onTrocar={setAba} abas={[{ id: 'vendas', rotulo: 'Vendas' }, { id: 'devolucoes', rotulo: 'Devoluções' }]} />
      {aba === 'vendas' && <Cartao>
        <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4">
          <Selecao value={filtro.canal_id} vazio="Todos os canais" onChange={(e) => setFiltro({ ...filtro, canal_id: e.target.value })} opcoes={(canais.dados || []).map((c) => ({ valor: c.id, rotulo: c.nome }))} />
          <Selecao value={filtro.status} vazio="Todos os status" onChange={(e) => setFiltro({ ...filtro, status: e.target.value })}
            opcoes={[['confirmada', 'Confirmada'], ['devolvida_parcial', 'Devolução parcial'], ['devolvida', 'Devolvida'], ['cancelada', 'Cancelada']].map(([valor, rotulo]) => ({ valor, rotulo }))} />
          <Entrada type="date" value={filtro.inicio} onChange={(e) => setFiltro({ ...filtro, inicio: e.target.value })} />
          <Entrada type="date" value={filtro.fim} onChange={(e) => setFiltro({ ...filtro, fim: e.target.value })} />
        </div>
        <div className="mb-2 text-sm text-stone-600">Total <b className="num">{brl(total)}</b> · margem <b className={`num ${margem < 0 ? 'text-red-700' : ''}`}>{brl(margem)}</b></div>
        <Erro>{vendas.erro}</Erro>
        <Tabela linhas={vendas.dados} aoClicar={(v) => setAberta(v.id)} vazio="Nenhuma venda no filtro."
          colunas={[
            { titulo: '#', render: (v) => v.id }, { titulo: 'Data', render: (v) => dataHora(v.data_venda) }, { titulo: 'Canal', campo: 'canal' },
            { titulo: 'Cliente / pedido ML', render: (v) => v.cliente || v.pedido_externo_id || '—' },
            { titulo: 'Valor', campo: 'valor_bruto', dinheiro: true, dir: true },
            { titulo: 'Margem', render: (v) => <span className={num(v.margem_rs) < 0 ? 'text-red-700' : ''}>{brl(v.margem_rs)}</span>, dir: true },
            { titulo: 'Status', render: (v) => <EtiquetaStatus status={v.status} /> },
          ]} />
      </Cartao>}
      {aba === 'devolucoes' && <Cartao>
        <Tabela linhas={devolucoes.dados} aoClicar={(d) => setAberta(d.venda_id)} vazio="Nenhuma devolução registrada."
          colunas={[{ titulo: '#', render: (d) => d.id }, { titulo: 'Venda', render: (d) => `#${d.venda_id}` }, { titulo: 'Data', render: (d) => dataHora(d.criado_em) },
            { titulo: 'Motivo', campo: 'motivo' }, { titulo: 'Itens', campo: 'itens', dir: true }, { titulo: 'Estorno', campo: 'valor_estorno', dinheiro: true, dir: true }]} />
      </Cartao>}
      {aberta && <DetalheVenda id={aberta} aoFechar={() => { setAberta(null); vendas.recarregar() }} />}
      {novaVenda && <ModalVendaManual aberto={novaVenda} aoFechar={() => setNovaVenda(false)} aoSalvar={(r) => { setNovaVenda(false); vendas.recarregar(); setAberta(r.venda_id) }} />}
    </>
  )
}

function DetalheVenda({ id, aoFechar }) {
  const v = useCarregar(() => api.get(`/vendas/${id}`), [id])
  const [devolver, setDevolver] = useState(null)
  const [executar, ocupado] = useAcao()
  const d = v.dados

  async function cancelar() {
    if (!window.confirm('Cancelar a venda? O estoque volta e a conta a receber pendente é cancelada.')) return
    if (await executar(() => api.post(`/vendas/${id}/cancelar`), 'Venda cancelada')) v.recarregar()
  }
  async function confirmarDevolucao() {
    const itens = devolver.itens.filter((i) => num(i.quantidade) > 0).map((i) => ({ produto_id: i.produto_id, quantidade: Number(i.quantidade), destino: i.destino }))
    const r = await executar(() => api.post(`/vendas/${id}/devolucoes`, { motivo: devolver.motivo, itens, valor_estorno: devolver.valor_estorno || '0', gerar_estorno: devolver.gerar_estorno }), 'Devolução registrada')
    if (r) { setDevolver(null); v.recarregar() }
  }

  return (
    <Modal aberto titulo={`Venda #${id}`} aoFechar={aoFechar} largura="max-w-4xl"
      rodape={d && d.status !== 'cancelada' && <>
        {d.devolviveis.some((x) => x.quantidade > 0) && <Botao onClick={() => setDevolver({ motivo: '', valor_estorno: '', gerar_estorno: true, itens: d.devolviveis.filter((x) => x.quantidade > 0).map((x) => ({ ...x, maximo: x.quantidade, quantidade: 0, destino: 'disponivel' })) })}>Registrar devolução / troca</Botao>}
        <Botao variante="perigo" onClick={cancelar}>Cancelar venda</Botao>
      </>}>
      <Erro>{v.erro}</Erro>
      {d && <>
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm"><EtiquetaStatus status={d.status} /> <span>{dataHora(d.data_venda)} · {d.canal}</span>
          {d.cliente && <span>· {d.cliente}</span>}{d.pedido_externo_id && <span className="font-mono text-xs">· ML {d.pedido_externo_id}</span>}</div>
        <Tabela linhas={d.itens} chave="sku" colunas={[
          { titulo: 'Item', render: (i) => <><span className="font-mono text-xs text-stone-500">{i.sku}</span> {i.nome}</> },
          { titulo: 'Qtd', campo: 'quantidade', dir: true }, { titulo: 'Preço', campo: 'preco_unitario', dinheiro: true, dir: true },
          { titulo: 'Custo (congelado)', campo: 'custo_unitario', dinheiro: true, dir: true }]} />
        <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-1 text-sm md:grid-cols-3">
          {[['Valor bruto', d.valor_bruto], ['Desconto', d.desconto], ['Comissão do canal', d.taxas], ['Nota fiscal', d.taxa_nf], ['Frete', d.frete],
            ['Custo das peças', d.custo_produtos], ['Embalagem + ERP custo', d.custos_extras], ['Repasse do canal', d.valor_liquido], ['Margem', d.margem_rs]].map(([r, val]) => (
            <div key={r} className="flex justify-between border-b border-stone-100 py-1"><dt className="text-stone-500">{r}</dt><dd className={`num ${r === 'Margem' && num(val) < 0 ? 'font-semibold text-red-700' : ''}`}>{brl(val)}</dd></div>
          ))}
        </dl>
        {d.observacao && <p className="mt-3 text-sm text-stone-500">{d.observacao}</p>}
        {d.devolucoes.length > 0 && <div className="mt-4 text-sm"><h3 className="mb-1 font-semibold">Devoluções</h3>
          {d.devolucoes.map((x) => <div key={x.id} className="text-stone-600">#{x.id} · {dataHora(x.criado_em)} · {x.motivo} · estorno {brl(x.valor_estorno)} · {x.itens.map((i) => `${i.quantidade} un. (${i.destino === 'disponivel' ? 'voltou ao estoque' : 'avariado'})`).join(', ')}</div>)}
        </div>}
      </>}
      <Modal aberto={Boolean(devolver)} titulo="Devolução / troca" aoFechar={() => setDevolver(null)}
        rodape={<><Botao onClick={() => setDevolver(null)}>Voltar</Botao><Botao variante="primario" disabled={ocupado} onClick={confirmarDevolucao}>Registrar</Botao></>}>
        {devolver && <div className="space-y-3">
          <Entrada rotulo="Motivo" value={devolver.motivo} onChange={(e) => setDevolver({ ...devolver, motivo: e.target.value })} placeholder="Produto trocado, incompatível, defeito…" />
          {devolver.itens.map((i, idx) => (
            <div key={i.produto_id} className="grid grid-cols-12 items-end gap-2 text-sm">
              <div className="col-span-6"><span className="font-mono text-xs text-stone-500">{i.sku}</span> {i.nome} <span className="text-xs text-stone-500">(até {i.maximo})</span></div>
              <Entrada className="col-span-2" type="number" min="0" max={i.maximo} value={i.quantidade} onChange={(e) => setDevolver({ ...devolver, itens: devolver.itens.map((x, j) => (j === idx ? { ...x, quantidade: e.target.value } : x)) })} />
              <Selecao className="col-span-4" value={i.destino} onChange={(e) => setDevolver({ ...devolver, itens: devolver.itens.map((x, j) => (j === idx ? { ...x, destino: e.target.value } : x)) })}
                opcoes={[{ valor: 'disponivel', rotulo: 'Volta ao estoque' }, { valor: 'avariado', rotulo: 'Avariado (não volta)' }]} />
            </div>
          ))}
          <div className="grid grid-cols-2 items-end gap-3">
            <Entrada rotulo="Valor a estornar ao cliente (R$)" type="number" step="0.01" value={devolver.valor_estorno} onChange={(e) => setDevolver({ ...devolver, valor_estorno: e.target.value })} />
            <Marcador rotulo="Lançar estorno no contas a pagar" checked={devolver.gerar_estorno} onChange={(e) => setDevolver({ ...devolver, gerar_estorno: e.target.checked })} />
          </div>
          <p className="text-xs text-stone-500">Troca: registre a devolução aqui e crie um novo orçamento para o item certo.</p>
        </div>}
      </Modal>
    </Modal>
  )
}
