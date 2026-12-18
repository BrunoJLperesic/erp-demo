import { api } from '../api.js'
import { brl, data, pct } from '../format.js'
import { Cabecalho, Cartao, Erro, Etiqueta, Indicador, Tabela, useCarregar } from '../ui.jsx'

export default function Painel() {
  const { dados: p, erro } = useCarregar(() => api.get('/painel'))
  if (erro) return <Erro>{erro}</Erro>
  if (!p) return null
  return (
    <>
      <Cabecalho titulo="Painel" subtitulo="Resumo do mês e pontos de atenção" />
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
