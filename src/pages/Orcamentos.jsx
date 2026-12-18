import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { brl, dataHora, escHtml, hojeISO, irPara, linkWhatsapp, num, pct } from '../format.js'
import { AreaTexto, Botao, Cabecalho, Cartao, Entrada, Erro, EtiquetaStatus, Marcador, Modal, SeletorItem, Selecao, Tabela, useAcao, useAviso, useCarregar } from '../ui.jsx'
import { EtiquetaMargem } from './Precificacao.jsx'

export default function Orcamentos({ params }) {
  const [status, setStatus] = useState('')
  const [aberto, setAberto] = useState(params.id ? Number(params.id) : null)
  const lista = useCarregar(() => api.get('/orcamentos', { status }), [status])
  return (
    <>
      <Cabecalho titulo="Orçamentos" subtitulo="Enviar reserva o estoque. Aprovar converte em venda e dá baixa automática.">
        <Botao variante="primario" onClick={() => setAberto('novo')}>Novo orçamento</Botao>
      </Cabecalho>
      <Cartao>
        <Selecao className="mb-3 w-52" value={status} onChange={(e) => setStatus(e.target.value)} vazio="Todos os status"
          opcoes={[['rascunho', 'Rascunho'], ['enviado', 'Enviado'], ['aprovado', 'Aprovado'], ['cancelado', 'Cancelado']].map(([valor, rotulo]) => ({ valor, rotulo }))} />
        <Erro>{lista.erro}</Erro>
        <Tabela linhas={lista.dados} aoClicar={(o) => setAberto(o.id)} vazio="Nenhum orçamento."
          colunas={[
            { titulo: '#', render: (o) => o.id }, { titulo: 'Cliente', render: (o) => o.cliente || '—' }, { titulo: 'Canal', campo: 'canal' },
            { titulo: 'Criado', render: (o) => dataHora(o.criado_em) }, { titulo: 'Itens', campo: 'itens', dir: true },
            { titulo: 'Total', campo: 'valor_total', dinheiro: true, dir: true },
            { titulo: 'Margem', render: (o) => <span className={num(o.margem_estimada) <= 0 ? 'text-red-700' : ''}>{brl(o.margem_estimada)} ({pct(o.margem_estimada_pct)})</span>, dir: true },
            { titulo: 'Status', render: (o) => <EtiquetaStatus status={o.status} /> },
          ]} />
      </Cartao>
      {aberto && <Editor id={aberto === 'novo' ? null : aberto} aoFechar={() => { setAberto(null); lista.recarregar() }} />}
    </>
  )
}

function textoWhatsapp(o) {
  const linhas = o.itens.map((i) => `• ${i.quantidade}× ${i.nome || i.sku} — ${brl(num(i.preco_unitario) * i.quantidade)}`)
  return [`*Orçamento #${o.id}*`, ...linhas, num(o.desconto) > 0 ? `Desconto: -${brl(o.desconto)}` : null, `*Total: ${brl(o.valor_total)}*`]
    .filter(Boolean).join('\n')
}

function imprimir(o) {
  const janela = window.open('', '_blank')
  if (!janela) return
  janela.opener = null
  const idSeguro = escHtml(o.id)
  const linhas = o.itens.map((i) => `<tr><td>${escHtml(i.sku)}</td><td>${escHtml(i.nome || '')}</td><td style="text-align:right">${escHtml(i.quantidade)}</td><td style="text-align:right">${escHtml(brl(i.preco_unitario))}</td><td style="text-align:right">${escHtml(brl(num(i.preco_unitario) * i.quantidade))}</td></tr>`).join('')
  janela.document.write(`<html><head><title>Orçamento ${idSeguro}</title><style>body{font-family:system-ui;padding:32px;color:#1c1917}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border-bottom:1px solid #ddd;padding:6px;text-align:left;font-size:13px}h1{font-size:20px}</style></head>
  <body><h1>Orçamento #${idSeguro}</h1><div>${o.cliente ? `Cliente: ${escHtml(o.cliente.nome)}` : ''}</div><div>Data: ${escHtml(new Date().toLocaleDateString('pt-BR'))}</div>
  <table><tr><th>SKU</th><th>Item</th><th style="text-align:right">Qtd</th><th style="text-align:right">Preço</th><th style="text-align:right">Subtotal</th></tr>${linhas}</table>
  ${num(o.desconto) > 0 ? `<p style="text-align:right">Desconto: -${escHtml(brl(o.desconto))}</p>` : ''}<h2 style="text-align:right">Total: ${escHtml(brl(o.valor_total))}</h2>${o.observacao ? `<p>${escHtml(o.observacao)}</p>` : ''}</body></html>`)
  janela.document.close()
  janela.print()
}

function Editor({ id, aoFechar }) {
  const [o, setO] = useState(null)
  const [aprovar, setAprovar] = useState(null)
  const [executar, ocupado] = useAcao()
  const avisar = useAviso()
  const canais = useCarregar(() => api.get('/canais'))
  const clientes = useCarregar(() => api.get('/clientes'))

  useEffect(() => {
    if (id) api.get(`/orcamentos/${id}`).then(setO).catch((e) => avisar(e.message, 'erro'))
    else setO({ status: 'rascunho', cliente_id: '', canal_id: '', desconto: '0', frete: '0', observacao: '', itens: [], analise: null })
  }, [id, avisar])
  useEffect(() => {
    if (o && !o.canal_id && canais.dados) setO((x) => ({ ...x, canal_id: canais.dados.find((c) => c.codigo === 'whatsapp')?.id || canais.dados[0]?.id }))
  }, [o, canais.dados])
  if (!o) return null

  const editavel = o.status === 'rascunho'
  async function adicionar(item) {
    let preco = item.custo
    try { preco = (await api.get('/orcamentos/sugerir-preco', { canal_id: o.canal_id, [item.tipo === 'kit' ? 'kit_id' : 'produto_id']: item.id })).preco_unitario ?? preco } catch { /* usa o custo */ }
    setO({ ...o, itens: [...o.itens, { produto_id: item.tipo === 'produto' ? item.id : null, kit_id: item.tipo === 'kit' ? item.id : null, sku: item.sku, nome: item.nome, tipo: item.tipo, disponivel: item.disponivel, quantidade: 1, preco_unitario: preco }] })
  }
  const corpo = () => ({ cliente_id: o.cliente_id ? Number(o.cliente_id) : null, canal_id: Number(o.canal_id), desconto: o.desconto || '0', frete: o.frete || '0',
    observacao: o.observacao || null, itens: o.itens.map((i) => ({ produto_id: i.produto_id, kit_id: i.kit_id, quantidade: Number(i.quantidade), preco_unitario: String(i.preco_unitario) })) })
  async function salvar() {
    const r = await executar(() => (o.id ? api.put(`/orcamentos/${o.id}`, corpo()) : api.post('/orcamentos', corpo())), 'Orçamento salvo')
    if (r) setO(r)
    return r
  }
  async function acao(caminho, mensagem) {
    if (editavel && !(await salvar())) return
    const r = await executar(() => api.post(`/orcamentos/${o.id}/${caminho}`), mensagem)
    if (r) setO(r)
  }
  async function confirmarAprovacao() {
    if (editavel && !(await salvar())) return
    const r = await executar(() => api.post(`/orcamentos/${o.id}/aprovar`, { ja_recebido: aprovar.ja_recebido, data_recebimento: aprovar.data_recebimento || null }), 'Venda registrada e estoque baixado')
    if (r) { setAprovar(null); aoFechar(); irPara('vendas', { id: r.venda_id }) }
  }
  const a = o.analise
  const cliente = (clientes.dados || []).find((c) => c.id === Number(o.cliente_id))
  const subtotal = o.itens.reduce((s, i) => s + num(i.quantidade) * num(i.preco_unitario), 0)

  return (
    <Modal aberto titulo={o.id ? `Orçamento #${o.id}` : 'Novo orçamento'} aoFechar={aoFechar} largura="max-w-5xl"
      rodape={<>
        {o.id && <>
          <Botao variante="fantasma" className="mr-auto" onClick={() => { navigator.clipboard?.writeText(textoWhatsapp(o)); avisar('Texto copiado') }}>Copiar texto</Botao>
          {cliente?.telefone_whatsapp && <a className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white" target="_blank" rel="noreferrer" href={linkWhatsapp(cliente.telefone_whatsapp, textoWhatsapp(o))}>WhatsApp</a>}
          <Botao variante="fantasma" onClick={() => imprimir(o)}>Imprimir / PDF</Botao>
        </>}
        {['rascunho', 'enviado'].includes(o.status) && o.id && <Botao variante="perigo" onClick={() => acao('cancelar', 'Orçamento cancelado e reserva liberada')}>Cancelar</Botao>}
        {o.status === 'enviado' && <Botao onClick={() => acao('voltar-rascunho', 'Voltou para rascunho; reserva liberada')}>Editar</Botao>}
        {editavel && <Botao disabled={ocupado} onClick={salvar}>Salvar</Botao>}
        {editavel && o.id && <Botao disabled={ocupado} onClick={() => acao('enviar', 'Enviado: estoque reservado')}>Enviar (reservar)</Botao>}
        {['rascunho', 'enviado'].includes(o.status) && o.id && <Botao variante="primario" onClick={() => setAprovar({ ja_recebido: true, data_recebimento: hojeISO() })}>Aprovar e converter em venda</Botao>}
      </>}>
      <div className="mb-3 flex items-center gap-2"><EtiquetaStatus status={o.status} />{o.enviado_em && <span className="text-xs text-stone-500">enviado {dataHora(o.enviado_em)}</span>}</div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Selecao rotulo="Cliente" className="col-span-2" disabled={!editavel} value={o.cliente_id ?? ''} vazio="Sem cliente" onChange={(e) => setO({ ...o, cliente_id: e.target.value })}
          opcoes={(clientes.dados || []).map((c) => ({ valor: c.id, rotulo: c.nome }))} />
        <Selecao rotulo="Canal" disabled={!editavel} value={o.canal_id ?? ''} onChange={(e) => setO({ ...o, canal_id: e.target.value })}
          opcoes={(canais.dados || []).map((c) => ({ valor: c.id, rotulo: c.nome }))} />
      </div>
      {editavel && <div className="mt-4"><SeletorItem aoEscolher={adicionar} placeholder="Adicionar peça ou kit…" /></div>}
      <table className="mt-3 w-full text-sm">
        <thead><tr className="border-b text-left text-xs uppercase text-stone-500"><th className="py-1">Item</th><th className="text-right">Disp.</th><th className="w-20 text-right">Qtd</th><th className="w-28 text-right">Preço un.</th><th className="w-28 text-right">Subtotal</th><th className="w-36 text-right">Margem un.</th><th className="w-6" /></tr></thead>
        <tbody>
          {o.itens.map((i, idx) => (
            <tr key={idx} className="border-b border-stone-100">
              <td className="py-1.5"><span className="font-mono text-xs text-stone-500">{i.sku}</span> {i.nome}</td>
              <td className={`num text-right text-xs ${num(i.disponivel) < num(i.quantidade) ? 'text-red-600' : 'text-stone-500'}`}>{i.disponivel ?? ''}</td>
              <td className="text-right"><input type="number" min="1" disabled={!editavel} className="w-16 rounded border border-stone-300 px-2 py-1 text-right" value={i.quantidade}
                onChange={(e) => setO({ ...o, itens: o.itens.map((x, j) => (j === idx ? { ...x, quantidade: e.target.value } : x)) })} /></td>
              <td className="text-right"><input type="number" step="0.01" disabled={!editavel} className="w-24 rounded border border-stone-300 px-2 py-1 text-right" value={i.preco_unitario}
                onChange={(e) => setO({ ...o, itens: o.itens.map((x, j) => (j === idx ? { ...x, preco_unitario: e.target.value } : x)) })} /></td>
              <td className="num text-right">{brl(num(i.quantidade) * num(i.preco_unitario))}</td>
              <td className="num text-right">{i.margem_unitaria !== undefined ? <>{brl(i.margem_unitaria)} <EtiquetaMargem faixa={i.faixa} /></> : <span className="text-xs text-stone-400">salve para ver</span>}</td>
              <td>{editavel && <button type="button" className="text-stone-400 hover:text-red-600" onClick={() => setO({ ...o, itens: o.itens.filter((_, j) => j !== idx) })}>✕</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 grid gap-3 md:grid-cols-4">
        <AreaTexto rotulo="Observação" className="md:col-span-2" disabled={!editavel} value={o.observacao ?? ''} onChange={(e) => setO({ ...o, observacao: e.target.value })} />
        <div className="space-y-2">
          <Entrada rotulo="Desconto (R$)" type="number" step="0.01" disabled={!editavel} value={o.desconto} onChange={(e) => setO({ ...o, desconto: e.target.value })} />
          <Entrada rotulo="Frete pago pela loja (R$)" type="number" step="0.01" disabled={!editavel} value={o.frete} onChange={(e) => setO({ ...o, frete: e.target.value })} />
        </div>
        <div className={`rounded-md p-3 text-right text-sm ${a?.alerta ? 'bg-red-50 ring-1 ring-red-200' : 'bg-stone-50'}`}>
          <div className="text-stone-500">Subtotal {brl(subtotal)}</div>
          <div className="num text-xl font-semibold">{brl(subtotal - num(o.desconto))}</div>
          {a && <div className={`mt-1 ${a.alerta ? 'font-semibold text-red-700' : 'text-stone-600'}`}>Margem {brl(a.margem_rs)} ({pct(a.margem_pct)}) <EtiquetaMargem faixa={a.faixa} /></div>}
          {a?.alerta && <div className="mt-1 text-xs text-red-700">Atenção: este orçamento fica abaixo da margem mínima.</div>}
        </div>
      </div>
      <Modal aberto={Boolean(aprovar)} titulo="Aprovar e converter em venda" aoFechar={() => setAprovar(null)} largura="max-w-md"
        rodape={<><Botao onClick={() => setAprovar(null)}>Voltar</Botao><Botao variante="primario" disabled={ocupado} onClick={confirmarAprovacao}>Confirmar venda</Botao></>}>
        {aprovar && <div className="space-y-3 text-sm">
          <p>O estoque será baixado (kits baixam cada componente) e uma conta a receber será criada.</p>
          <Marcador rotulo="Pagamento já recebido" checked={aprovar.ja_recebido} onChange={(e) => setAprovar({ ...aprovar, ja_recebido: e.target.checked })} />
          <Entrada rotulo={aprovar.ja_recebido ? 'Data do recebimento' : 'Previsão de recebimento'} type="date" value={aprovar.data_recebimento} onChange={(e) => setAprovar({ ...aprovar, data_recebimento: e.target.value })} />
        </div>}
      </Modal>
    </Modal>
  )
}
