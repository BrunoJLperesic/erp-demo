import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { brl, data, dataHora, num, pct } from '../format.js'
import { Cabecalho, Cartao, Erro, Etiqueta, Indicador, Tabela, useCarregar } from '../ui.jsx'

const PERIODOS = [
  ['7d', '7 dias'],
  ['30d', '30 dias'],
  ['90d', '90 dias'],
]

function corCanal(codigo) {
  if (codigo === 'whatsapp') return 'bg-emerald-500'
  if (codigo === 'ml_premium') return 'bg-marca-500'
  return 'bg-marca-600'
}

export default function Painel() {
  const [periodo, setPeriodo] = useState('30d')
  const [selecionado, setSelecionado] = useState(null)
  const painel = useCarregar(() => api.get('/painel'))
  const vendasPer = useCarregar(() => api.get('/painel/vendas-periodo', { periodo }), [periodo])

  useEffect(() => {
    const recarregar = () => {
      painel.recarregar()
      vendasPer.recarregar()
    }
    window.addEventListener('erp:dados-atualizados', recarregar)
    return () => window.removeEventListener('erp:dados-atualizados', recarregar)
  }, [painel.recarregar, vendasPer.recarregar])

  useEffect(() => {
    setSelecionado(null)
  }, [periodo])

  if (painel.erro) return <Erro>{painel.erro}</Erro>
  const p = painel.dados
  if (!p) return null

  const vp = vendasPer.dados
  const serie = vp?.serie || []
  const maior = Math.max(1, ...serie.map((x) => Math.max(num(x.faturamento), num(x.margem))))
  const ativo = selecionado !== null ? serie[selecionado] : null

  return (
    <>
      <Cabecalho titulo="Painel" subtitulo="Resumo do mês, evolução de vendas e pontos de atenção" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador rotulo="Faturamento no mês" valor={brl(p.faturamento_mes)} detalhe={`${p.vendas_mes} vendas`} />
        <Indicador rotulo="Margem no mês" valor={brl(p.margem_mes)} detalhe={pct(p.margem_mes_pct)} tom={Number(p.margem_mes) < 0 ? 'vermelho' : 'verde'} />
        <Indicador rotulo="Saldo Mercado Pago" valor={brl(p.saldo_atual)} detalhe={`Entrou ${brl(p.entradas_mes)} · saiu ${brl(p.saidas_mes)}`} />
        <Indicador rotulo="Valor em estoque" valor={brl(p.valor_estoque)} detalhe="pelo custo atual" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <a href="#/produtos?situacao=abaixo_minimo"><Indicador rotulo="Abaixo do mínimo" valor={p.produtos_abaixo_minimo} tom={p.produtos_abaixo_minimo ? 'marca' : 'neutro'} detalhe="ver produtos →" /></a>
        <a href="#/produtos?situacao=negativo"><Indicador rotulo="Estoque negativo" valor={p.produtos_negativos} tom={p.produtos_negativos ? 'vermelho' : 'neutro'} detalhe="crossdocking a repor →" /></a>
        <a href="#/orcamentos"><Indicador rotulo="Orçamentos enviados" valor={p.orcamentos_enviados} detalhe={`${brl(p.orcamentos_enviados_valor)} reservados`} /></a>
        <a href="#/mercado-livre"><Indicador rotulo="Erros de sincronização" valor={p.erros_sincronizacao} tom={p.erros_sincronizacao ? 'vermelho' : 'neutro'} detalhe="Mercado Livre →" /></a>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <Cartao
          titulo="Últimas vendas por período"
          className="lg:col-span-2"
          acoes={
            <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5">
              {PERIODOS.map(([id, rotulo]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPeriodo(id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    periodo === id ? 'bg-marca-600 text-white shadow-sm' : 'text-stone-600 hover:text-tinta'
                  }`}
                >
                  {rotulo}
                </button>
              ))}
            </div>
          }
        >
          <Erro>{vendasPer.erro}</Erro>
          {vp && (
            <>
              <div className="mb-4 grid grid-cols-2 gap-3 rounded-lg bg-stone-50 p-3 sm:grid-cols-4">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wide text-stone-500">Faturamento</div>
                  <div className="num mt-0.5 text-lg font-semibold text-tinta">{brl(vp.total_bruto)}</div>
                  {vp.variacao_pct !== null && (
                    <div className="mt-0.5">
                      <Etiqueta tom={num(vp.variacao_pct) >= 0 ? 'verde' : 'vermelho'}>
                        {num(vp.variacao_pct) >= 0 ? '+' : ''}{pct(vp.variacao_pct, 1)} vs anterior
                      </Etiqueta>
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wide text-stone-500">Margem líquida</div>
                  <div className={`num mt-0.5 text-lg font-semibold ${num(vp.total_margem) < 0 ? 'text-red-700' : 'text-emerald-700'}`}>{brl(vp.total_margem)}</div>
                  <div className="mt-0.5 text-xs text-stone-500">{pct(vp.margem_pct)}</div>
                </div>
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wide text-stone-500">Vendas</div>
                  <div className="num mt-0.5 text-lg font-semibold text-tinta">{vp.quantidade_vendas}</div>
                  <div className="mt-0.5 text-xs text-stone-500">pedido(s)</div>
                </div>
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wide text-stone-500">Ticket médio</div>
                  <div className="num mt-0.5 text-lg font-semibold text-tinta">{brl(vp.ticket_medio)}</div>
                  <div className="mt-0.5 text-xs text-stone-500">{data(vp.inicio).slice(0, 5)} a {data(vp.fim).slice(0, 5)}</div>
                </div>
              </div>

              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm bg-marca-600" aria-hidden="true" />
                    Faturamento bruto
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm bg-emerald-500" aria-hidden="true" />
                    Margem líquida
                  </span>
                </div>
                <span className="num">Pico: {brl(maior)}</span>
              </div>

              <div className="mb-2 min-h-8 rounded-md bg-marca-50/60 px-3 py-1.5 text-xs text-stone-700">
                {ativo ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="font-semibold text-tinta">{ativo.intervalo}</span>
                    <span className="num">Faturamento: <b>{brl(ativo.faturamento)}</b></span>
                    <span className="num text-emerald-700">Margem: <b>{brl(ativo.margem)}</b></span>
                    <span className="num text-stone-500">{ativo.vendas} venda(s)</span>
                  </div>
                ) : (
                  <span className="text-stone-500">Passe o mouse ou toque em uma barra para ver os detalhes do intervalo.</span>
                )}
              </div>

              <div className="relative h-52 pt-3">
                <div className="pointer-events-none absolute inset-x-0 bottom-7 top-3 flex flex-col justify-between">
                  {[maior, maior / 2, 0].map((v, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="num w-14 shrink-0 text-right text-[10px] text-stone-400">
                        {v >= 1000 ? `R$${(v / 1000).toFixed(1)}k` : `R$${Math.round(v)}`}
                      </span>
                      <div className={`flex-1 ${idx === 2 ? 'border-b border-stone-300' : 'border-b border-dashed border-stone-200'}`} />
                    </div>
                  ))}
                </div>

                <div className="relative ml-16 flex h-full items-end gap-1 pb-7 sm:gap-1.5">
                  {serie.map((item, idx) => {
                    const altFat = item.faturamento > 0 ? Math.max(4, (item.faturamento / maior) * 100) : 0
                    const altMg = item.margem > 0 ? Math.max(3, (item.margem / maior) * 100) : 0
                    const mostrarRotulo = periodo !== '30d' || idx % 2 === 0 || idx === serie.length - 1
                    const emFoco = selecionado === idx
                    return (
                      <button
                        key={item.inicio}
                        type="button"
                        onMouseEnter={() => setSelecionado(idx)}
                        onFocus={() => setSelecionado(idx)}
                        onClick={() => setSelecionado(idx)}
                        title={`${item.intervalo}: ${brl(item.faturamento)} (${item.vendas} venda(s))`}
                        className={`group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-t transition ${emFoco ? 'bg-marca-50/70' : 'hover:bg-stone-50'}`}
                      >
                        <div className="flex h-full w-full items-end justify-center gap-0.5 px-0.5">
                          <div
                            className="w-1/2 max-w-4 rounded-t bg-gradient-to-t from-marca-700 to-marca-500 transition-all"
                            style={{ height: `${altFat}%` }}
                          />
                          <div
                            className="w-1/2 max-w-3 rounded-t bg-emerald-500 transition-all"
                            style={{ height: `${altMg}%` }}
                          />
                        </div>
                        <span className={`absolute -bottom-6 whitespace-nowrap text-[10px] ${emFoco ? 'font-semibold text-marca-700' : 'text-stone-500'} ${mostrarRotulo ? '' : 'hidden sm:inline sm:opacity-0'}`}>
                          {item.rotulo}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </>
          )}
        </Cartao>

        <Cartao
          titulo="Por canal e pedidos recentes"
          acoes={<a href="#/vendas" className="text-xs font-medium text-marca-700 hover:underline">Ver todas →</a>}
        >
          {vp && (
            <div className="space-y-5">
              <div className="space-y-3">
                {vp.por_canal.map((c) => (
                  <div key={c.id}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-stone-700">{c.nome}</span>
                      <span className="num whitespace-nowrap font-semibold text-tinta">{brl(c.faturamento)}</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100">
                      <div className={`h-full rounded-full ${corCanal(c.codigo)}`} style={{ width: `${c.pct}%` }} />
                    </div>
                    <div className="mt-0.5 flex justify-between text-[11px] text-stone-500">
                      <span>{c.vendas} venda(s)</span>
                      <span className="num">{pct(c.pct, 0)}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-stone-100 pt-3">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">Últimas vendas</div>
                <div className="divide-y divide-stone-100">
                  {vp.ultimas_vendas.slice(0, 4).map((v) => (
                    <a
                      key={v.id}
                      href={`#/vendas?id=${v.id}`}
                      className="block rounded px-1.5 py-2 transition hover:bg-marca-50/60"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-medium text-tinta">
                          #{v.id} · {v.cliente || (v.pedido_externo_id ? `ML ${v.pedido_externo_id}` : 'Consumidor')}
                        </span>
                        <span className="num whitespace-nowrap font-semibold text-tinta">{brl(v.valor_bruto)}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-stone-600">{v.resumo}</div>
                      <div className="mt-0.5 flex items-center justify-between text-[10px] text-stone-400">
                        <span>{v.canal}</span>
                        <span>{dataHora(v.data_venda)}</span>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}
        </Cartao>
      </div>

      <Cartao titulo={`Contas a vencer nos próximos 7 dias${p.vencidos ? ` · ${p.vencidos} vencida(s)` : ''}`} className="mt-5"
        acoes={<a href="#/financeiro" className="text-sm text-marca-700 hover:underline">Fluxo de caixa →</a>}>
        <Tabela linhas={p.a_vencer_7_dias} vazio="Nenhuma conta vencendo nesta semana."
          colunas={[
            { titulo: 'Vencimento', render: (l) => data(l.data_vencimento) },
            { titulo: 'Tipo', render: (l) => <Etiqueta tom={l.tipo === 'pagar' ? 'vermelho' : 'verde'}>{l.tipo === 'pagar' ? 'Pagar' : 'Receber'}</Etiqueta> },
            { titulo: 'Descrição', campo: 'descricao' },
            { titulo: 'Valor', campo: 'valor', dinheiro: true, dir: true },
          ]} />
      </Cartao>
    </>
  )
}
