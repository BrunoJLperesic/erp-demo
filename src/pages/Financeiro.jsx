import { useState } from 'react'
import { api } from '../api.js'
import { brl, data, hojeISO, irPara, num } from '../format.js'
import { Abas, Botao, Cabecalho, Cartao, Entrada, Erro, Etiqueta, EtiquetaStatus, Indicador, Marcador, Modal, Selecao, Tabela, useAcao, useCarregar } from '../ui.jsx'
import ModalVendaManual from '../components/ModalVendaManual.jsx'

function inicioMes() { return `${hojeISO().slice(0, 8)}01` }
function fimMes() { const d = new Date(); const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return `${hojeISO().slice(0, 8)}${String(ultimo).padStart(2, '0')}` }

export default function Financeiro() {
  const [aba, setAba] = useState('fluxo')
  const [periodo, setPeriodo] = useState({ inicio: inicioMes(), fim: fimMes() })
  const [novo, setNovo] = useState(null)
  const [vendaManual, setVendaManual] = useState(false)
  const fluxo = useCarregar(() => api.get('/financeiro/fluxo', periodo), [periodo])
  return (
    <>
      <Cabecalho titulo="Fluxo de caixa" subtitulo="Conta Mercado Pago: contas a pagar, a receber, vendas manuais (ML pré-API e WhatsApp) e saldo do período.">
        <div className="flex flex-wrap gap-2">
          <Botao onClick={() => setVendaManual(true)}>+ Lançar venda manual (ML / WhatsApp)</Botao>
          <Botao variante="primario" onClick={() => setNovo({ tipo: 'pagar', categoria: '', descricao: '', valor: '', data_vencimento: hojeISO(), parcelas: 1, intervalo_dias: 30, pago: false })}>Novo lançamento</Botao>
        </div>
      </Cabecalho>
      <div className="mb-4 flex flex-wrap items-end gap-2">
        <Entrada rotulo="De" type="date" value={periodo.inicio} onChange={(e) => setPeriodo({ ...periodo, inicio: e.target.value })} />
        <Entrada rotulo="Até" type="date" value={periodo.fim} onChange={(e) => setPeriodo({ ...periodo, fim: e.target.value })} />
        <Botao variante="fantasma" onClick={() => setPeriodo({ inicio: inicioMes(), fim: fimMes() })}>Este mês</Botao>
        <Botao variante="fantasma" onClick={() => setPeriodo({ inicio: hojeISO(-30), fim: hojeISO() })}>Últimos 30 dias</Botao>
      </div>
      <Abas ativa={aba} onTrocar={setAba} abas={[{ id: 'fluxo', rotulo: 'Resumo do período' }, { id: 'lancamentos', rotulo: 'Lançamentos' }]} />
      {aba === 'fluxo' && <Resumo fluxo={fluxo} />}
      {aba === 'lancamentos' && <Lancamentos periodo={periodo} aoMudar={fluxo.recarregar} />}
      {novo && <NovoLancamento inicial={novo} aoFechar={() => setNovo(null)} aoSalvar={() => { setNovo(null); fluxo.recarregar(); setAba('lancamentos') }} />}
      {vendaManual && <ModalVendaManual aberto={vendaManual} aoFechar={() => setVendaManual(false)} aoSalvar={() => { setVendaManual(false); fluxo.recarregar(); setAba('lancamentos') }} />}
    </>
  )
}

function Resumo({ fluxo }) {
  const f = fluxo.dados
  if (fluxo.erro) return <Erro>{fluxo.erro}</Erro>
  if (!f) return null
  const maior = Math.max(1, ...f.serie.map((d) => Math.max(num(d.entradas), num(d.saidas))))
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador rotulo="Entrou" valor={brl(f.entradas)} tom="verde" detalhe={`+ ${brl(f.a_receber_periodo)} a receber`} />
        <Indicador rotulo="Saiu" valor={brl(f.saidas)} tom="vermelho" detalhe={`+ ${brl(f.a_pagar_periodo)} a pagar`} />
        <Indicador rotulo="Saldo do período" valor={brl(f.saldo_periodo)} tom={num(f.saldo_periodo) < 0 ? 'vermelho' : 'neutro'}
          detalhe={`Previsto: ${brl(num(f.saldo_periodo) + num(f.a_receber_periodo) - num(f.a_pagar_periodo))}`} />
        <Indicador rotulo="Saldo atual da conta" valor={brl(f.saldo_atual)} detalhe={`saldo inicial ${brl(f.saldo_inicial)}`} />
      </div>
      <Cartao titulo="Entradas e saídas por dia" className="mt-4">
        {f.serie.length === 0 ? <p className="py-6 text-center text-sm text-stone-500">Nada pago ou recebido no período.</p> : (
          <div className="flex h-40 items-end gap-1 overflow-x-auto">
            {f.serie.map((d) => (
              <div key={d.data} className="flex min-w-6 flex-1 flex-col items-center gap-0.5" title={`${data(d.data)}: +${brl(d.entradas)} / -${brl(d.saidas)}`}>
                <div className="flex h-32 w-full items-end gap-px">
                  <div className="flex-1 rounded-t bg-emerald-500" style={{ height: `${(num(d.entradas) / maior) * 100}%` }} />
                  <div className="flex-1 rounded-t bg-red-400" style={{ height: `${(num(d.saidas) / maior) * 100}%` }} />
                </div>
                <div className="text-[10px] text-stone-500">{data(d.data).slice(0, 5)}</div>
              </div>
            ))}
          </div>
        )}
      </Cartao>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Cartao titulo="A vencer nos próximos 7 dias"><ListaCurta itens={f.a_vencer_7_dias} /></Cartao>
        <Cartao titulo="Vencidos e não pagos"><ListaCurta itens={f.vencidos} /></Cartao>
      </div>
    </>
  )
}

function ListaCurta({ itens }) {
  return <Tabela linhas={itens} vazio="Nenhum." colunas={[
    { titulo: 'Venc.', render: (l) => data(l.data_vencimento) },
    { titulo: '', render: (l) => <Etiqueta tom={l.tipo === 'pagar' ? 'vermelho' : 'verde'}>{l.tipo === 'pagar' ? 'Pagar' : 'Receber'}</Etiqueta> },
    { titulo: 'Descrição', campo: 'descricao' }, { titulo: 'Valor', campo: 'valor', dinheiro: true, dir: true }]} />
}

function Lancamentos({ periodo, aoMudar }) {
  const [filtro, setFiltro] = useState({ tipo: '', status: '', q: '' })
  const lista = useCarregar(() => api.get('/financeiro/lancamentos', { ...filtro, ...periodo }), [filtro, periodo])
  const [executar] = useAcao()
  async function acao(l, caminho, mensagem) {
    if (await executar(() => api.post(`/financeiro/lancamentos/${l.id}/${caminho}`, {}), mensagem)) { lista.recarregar(); aoMudar() }
  }
  return (
    <Cartao>
      <div className="mb-3 grid grid-cols-3 gap-2">
        <Selecao value={filtro.tipo} vazio="Pagar e receber" onChange={(e) => setFiltro({ ...filtro, tipo: e.target.value })} opcoes={[{ valor: 'pagar', rotulo: 'A pagar' }, { valor: 'receber', rotulo: 'A receber' }]} />
        <Selecao value={filtro.status} vazio="Todos os status" onChange={(e) => setFiltro({ ...filtro, status: e.target.value })} opcoes={[{ valor: 'pendente', rotulo: 'Pendente' }, { valor: 'pago', rotulo: 'Pago' }, { valor: 'cancelado', rotulo: 'Cancelado' }]} />
        <Entrada placeholder="Buscar descrição ou categoria" value={filtro.q} onChange={(e) => setFiltro({ ...filtro, q: e.target.value })} />
      </div>
      <Erro>{lista.erro}</Erro>
      <Tabela linhas={lista.dados} vazio="Nenhum lançamento no período."
        colunas={[
          { titulo: 'Vencimento', render: (l) => <span className={l.status === 'pendente' && l.data_vencimento < hojeISO() ? 'font-semibold text-red-700' : ''}>{data(l.data_vencimento)}</span> },
          { titulo: 'Tipo', render: (l) => <Etiqueta tom={l.tipo === 'pagar' ? 'vermelho' : 'verde'}>{l.tipo === 'pagar' ? 'Pagar' : 'Receber'}</Etiqueta> },
          { titulo: 'Descrição', render: (l) => (
            <div className="flex items-center gap-2">
              <span>{l.descricao}</span>
              {l.origem_tipo === 'venda' && l.origem_id && (
                <button type="button" className="text-xs font-medium text-marca-700 underline" onClick={() => irPara('vendas', { id: l.origem_id })}>
                  ver venda
                </button>
              )}
            </div>
          ) },
          { titulo: 'Categoria', campo: 'categoria' },
          { titulo: 'Valor', campo: 'valor', dinheiro: true, dir: true }, { titulo: 'Pago em', render: (l) => data(l.data_pagamento) },
          { titulo: 'Status', render: (l) => <EtiquetaStatus status={l.status} /> },
          { titulo: '', render: (l) => <div className="flex justify-end gap-1">
            {l.status === 'pendente' && <Botao className="text-xs" onClick={() => acao(l, 'pagar', 'Marcado como pago')}>{l.tipo === 'pagar' ? 'Pagar' : 'Recebido'}</Botao>}
            {l.status === 'pago' && <Botao variante="fantasma" className="text-xs" onClick={() => acao(l, 'reabrir', 'Reaberto')}>Reabrir</Botao>}
            {l.status === 'pendente' && l.origem_tipo === 'manual' && <Botao variante="fantasma" className="text-xs" onClick={() => acao(l, 'cancelar', 'Cancelado')}>Cancelar</Botao>}
          </div> },
        ]} />
    </Cartao>
  )
}

function NovoLancamento({ inicial, aoFechar, aoSalvar }) {
  const [l, setL] = useState(inicial)
  const [executar, ocupado] = useAcao()
  const campo = (n) => ({ value: l[n], onChange: (e) => setL({ ...l, [n]: e.target.value }) })
  async function salvar() {
    const r = await executar(() => api.post('/financeiro/lancamentos', { ...l, parcelas: Number(l.parcelas), intervalo_dias: Number(l.intervalo_dias) }), 'Lançamento criado')
    if (r) aoSalvar()
  }
  return (
    <Modal aberto titulo="Novo lançamento" aoFechar={aoFechar} largura="max-w-lg"
      rodape={<><Botao onClick={aoFechar}>Cancelar</Botao><Botao variante="primario" disabled={ocupado} onClick={salvar}>Salvar</Botao></>}>
      <div className="grid grid-cols-2 gap-3">
        <Selecao rotulo="Tipo" {...campo('tipo')} opcoes={[{ valor: 'pagar', rotulo: 'Conta a pagar' }, { valor: 'receber', rotulo: 'Conta a receber' }]} />
        <Entrada rotulo="Categoria" {...campo('categoria')} placeholder="aluguel, internet, embalagens…" list="categorias" />
        <datalist id="categorias">{['aluguel', 'internet', 'embalagens', 'frete', 'impostos', 'salários', 'sistema', 'outros'].map((c) => <option key={c} value={c} />)}</datalist>
        <Entrada rotulo="Descrição" className="col-span-2" {...campo('descricao')} />
        <Entrada rotulo="Valor total (R$)" type="number" step="0.01" {...campo('valor')} />
        <Entrada rotulo="Vencimento (1ª parcela)" type="date" {...campo('data_vencimento')} />
        <Entrada rotulo="Parcelas" type="number" min="1" {...campo('parcelas')} />
        <Entrada rotulo="Intervalo entre parcelas (dias)" type="number" {...campo('intervalo_dias')} />
        <div className="col-span-2"><Marcador rotulo="Já foi pago/recebido" checked={l.pago} onChange={(e) => setL({ ...l, pago: e.target.checked })} /></div>
      </div>
    </Modal>
  )
}
