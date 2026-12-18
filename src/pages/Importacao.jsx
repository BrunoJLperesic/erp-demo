import { useState } from 'react'
import { api } from '../api.js'
import { brl, pct } from '../format.js'
import { Abas, Botao, Cabecalho, Cartao, Erro, Etiqueta, Selecao, Tabela, useAcao, useAviso } from '../ui.jsx'
import { EtiquetaMargem } from './Precificacao.jsx'

const CAMPOS = [
  ['sku', 'SKU (vazio = auto)'],
  ['nome', 'Nome do produto'],
  ['marca', 'Marca'],
  ['tipo', 'Tipo'],
  ['subtipo_ou_especificacao', 'Subtipo / especificação'],
  ['unidade', 'Unidade'],
  ['custo', 'Custo (fonte oficial)'],
  ['custo_embalagem', 'Embalagem (R$)'],
  ['custo_operacional', 'ERP custo (R$)'],
  ['estoque', 'Estoque atual'],
  ['estoque_minimo', 'Estoque mínimo'],
  ['qtd_publicada_sem_estoque', 'Publicar s/ estoque'],
  ['codigo_fabricante', 'Código fabricante'],
  ['codigo_oem', 'Part Number / EAN'],
  ['imagem_url', 'Imagem URL'],
]
const TOM = { novo: 'azul', atualizar: 'verde', ok: 'verde', aviso: 'amarelo', revisar: 'vermelho', erro: 'vermelho', sku_nao_encontrado: 'vermelho', substituida: 'cinza' }
const ROTULO = { novo: 'novo', atualizar: 'atualizar', ok: 'ok', aviso: 'aviso', revisar: 'revisar', erro: 'erro', sku_nao_encontrado: 'SKU não encontrado', substituida: 'substituída (vale a última)' }

export default function Importacao() {
  const [aba, setAba] = useState('estoque')
  return (
    <>
      <Cabecalho titulo="Importar planilhas" subtitulo="Cadastre ou atualize vários produtos por arquivo Excel (.xlsx) ou CSV, sempre com pré-visualização antes de gravar." />
      <Abas ativa={aba} onTrocar={setAba} abas={[{ id: 'estoque', rotulo: '1. Tabela de produtos e estoque (.xlsx / .csv)' }, { id: 'precificador', rotulo: '2. CSV do precificador' }]} />
      {aba === 'estoque' ? <PlanilhaEstoque /> : <Precificador />}
    </>
  )
}

function Resumo({ linhas }) {
  const contagem = linhas.reduce((c, l) => ({ ...c, [l.status]: (c[l.status] || 0) + 1 }), {})
  return <div className="mb-3 flex flex-wrap gap-2">{Object.entries(contagem).map(([s, n]) => <Etiqueta key={s} tom={TOM[s]}>{n} {ROTULO[s] || s}</Etiqueta>)}</div>
}

export function PlanilhaEstoque({ aoConcluir }) {
  const [arquivo, setArquivo] = useState(null)
  const [analise, setAnalise] = useState(null)
  const [mapa, setMapa] = useState({})
  const [linhas, setLinhas] = useState(null)
  const [executar, ocupado] = useAcao()
  const avisar = useAviso()

  async function escolher(f) {
    setArquivo(f); setLinhas(null)
    const r = await executar(() => api.enviarArquivo('/importacao/estoque/analisar', f))
    if (r) { setAnalise(r); setMapa(r.sugestao) }
  }
  const mapeamento = () => JSON.stringify(Object.fromEntries(Object.entries(mapa).map(([k, v]) => [k, v || null])))
  async function previsualizar() {
    const r = await executar(() => api.enviarArquivo('/importacao/estoque/preview', arquivo, { mapeamento: mapeamento() }))
    if (r) setLinhas(r)
  }
  async function confirmar() {
    const r = await executar(() => api.enviarArquivo('/importacao/estoque/confirmar', arquivo, { mapeamento: mapeamento() }))
    if (r) {
      setLinhas(null); setAnalise(null); setArquivo(null)
      avisar(`Importação concluída: ${r.criados} criados, ${r.atualizados} atualizados, ${r.ajustes_estoque} saldos ajustados.`)
      aoConcluir?.(r)
    }
  }
  async function baixarModelo(formato) {
    try {
      await api.baixarArquivo(`/importacao/estoque/modelo?formato=${formato}`, `modelo_cadastro_produtos.${formato}`)
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  const podePrevisualizar = Boolean(mapa.sku || mapa.nome)
  const qtdValidas = (linhas || []).filter((l) => l.status === 'novo' || l.status === 'atualizar').length

  return (
    <div className="space-y-4">
      <Cartao
        titulo="Arquivo de tabela (.xlsx ou .csv)"
        acoes={
          <div className="flex flex-wrap gap-2">
            <Botao variante="fantasma" className="text-xs" onClick={() => baixarModelo('xlsx')}>Baixar modelo Excel (.xlsx)</Botao>
            <Botao variante="fantasma" className="text-xs" onClick={() => baixarModelo('csv')}>Baixar modelo (.csv)</Botao>
          </div>
        }
      >
        <p className="mb-3 text-sm text-stone-600">
          Envie uma planilha <b>Excel (.xlsx)</b> ou <b>CSV</b> para cadastrar vários produtos de uma vez ou atualizar os existentes.
          Se a planilha não tiver coluna de SKU (ou deixar em branco), o sistema gera automaticamente o próximo SKU de 3 dígitos.
          Cada saldo informado gera uma movimentação de &quot;importação&quot; no extrato.
        </p>
        <input
          type="file"
          accept=".xlsx,.csv,.tsv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={(e) => e.target.files[0] && escolher(e.target.files[0])}
        />
      </Cartao>
      {analise && (
        <Cartao
          titulo={`Colunas identificadas (${analise.total_linhas} linhas)`}
          acoes={<Botao variante="primario" disabled={ocupado || !podePrevisualizar} onClick={previsualizar}>Pré-visualizar</Botao>}
        >
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {CAMPOS.map(([campo, rotulo]) => (
              <Selecao
                key={campo}
                rotulo={rotulo}
                value={mapa[campo] || ''}
                vazio={campo === 'sku' ? '— gerar SKU automático —' : '— não importar —'}
                onChange={(e) => setMapa({ ...mapa, [campo]: e.target.value })}
                opcoes={analise.colunas.map((c) => ({ valor: c, rotulo: c }))}
              />
            ))}
          </div>
        </Cartao>
      )}
      {linhas && (
        <Cartao
          titulo="Pré-visualização"
          acoes={
            <Botao variante="primario" disabled={ocupado || qtdValidas === 0} onClick={confirmar}>
              {qtdValidas > 0 ? `Confirmar (${qtdValidas} produto${qtdValidas > 1 ? 's' : ''})` : 'Nenhuma linha válida para gravar'}
            </Botao>
          }
        >
          <Resumo linhas={linhas} />
          <Tabela
            linhas={linhas}
            chave="linha"
            colunas={[
              { titulo: 'Linha', campo: 'linha' },
              {
                titulo: 'SKU',
                render: (l) => (
                  <span className="font-mono text-xs">
                    {l.sku || '—'} {l.sku_gerado && <Etiqueta tom="azul">auto</Etiqueta>}
                  </span>
                ),
              },
              { titulo: 'Nome', render: (l) => l.dados.nome || '' },
              { titulo: 'Marca / Tipo', render: (l) => [l.dados.marca, l.dados.tipo].filter(Boolean).join(' · ') },
              { titulo: 'Custo', render: (l) => (l.dados.custo != null ? brl(l.dados.custo) : ''), dir: true },
              { titulo: 'Estoque', render: (l) => (l.dados.estoque != null ? `${l.estoque_atual ?? 0} → ${l.dados.estoque}` : ''), dir: true },
              { titulo: 'Status', render: (l) => <Etiqueta tom={TOM[l.status]}>{ROTULO[l.status]}</Etiqueta> },
              { titulo: 'Problemas', render: (l) => <span className="text-xs text-red-700">{l.erros.join('; ')}</span> },
            ]}
          />
        </Cartao>
      )}
    </div>
  )
}

function Precificador() {
  const [arquivo, setArquivo] = useState(null)
  const [linhas, setLinhas] = useState(null)
  const [erro, setErro] = useState(null)
  const [executar, ocupado] = useAcao()
  async function escolher(f) {
    setArquivo(f); setErro(null)
    try { setLinhas(await api.enviarArquivo('/importacao/precificador/preview', f)) } catch (e) { setErro(e.message); setLinhas(null) }
  }
  async function confirmar() {
    const r = await executar(() => api.enviarArquivo('/importacao/precificador/confirmar', arquivo))
    if (r) { setLinhas(null); window.alert(`${r.importados} preços importados, ${r.ignorados} ignorados.`) }
  }
  return (
    <div className="space-y-4">
      <Cartao titulo="Arquivo exportado pelo seu precificador">
        <p className="mb-3 text-sm text-stone-600">Use &quot;Exportar CSV&quot; no precificador. A comissão de cada linha decide o canal: abaixo de 15% → ML Clássico; 15% ou mais → ML Premium. SKU repetido: vale o último. Importe a planilha de estoque antes, para os SKUs existirem.</p>
        <input type="file" accept=".csv,text/csv" onChange={(e) => e.target.files[0] && escolher(e.target.files[0])} />
      </Cartao>
      <Erro>{erro}</Erro>
      {linhas && <Cartao titulo="Pré-visualização" acoes={<Botao variante="primario" disabled={ocupado} onClick={confirmar}>Importar linhas OK e com aviso</Botao>}>
        <Resumo linhas={linhas} />
        <Tabela linhas={linhas} chave="linha" colunas={[
          { titulo: 'SKU', render: (l) => <span className="font-mono text-xs">{l.sku}</span> }, { titulo: 'Item', render: (l) => l.nome || '—' },
          { titulo: 'Canal', render: (l) => (l.canal_codigo === 'ml_premium' ? 'Premium' : l.canal_codigo === 'ml_classico' ? 'Clássico' : '—') },
          { titulo: 'Preço', campo: 'preco_final', dinheiro: true, dir: true }, { titulo: 'Comissão', render: (l) => (l.comissao_pct != null ? pct(l.comissao_pct, 2) : '—'), dir: true },
          { titulo: 'Frete', campo: 'frete', dinheiro: true, dir: true },
          { titulo: 'Margem', render: (l) => (l.margem_calculada != null ? <>{brl(l.margem_calculada)} <EtiquetaMargem faixa={l.faixa} /></> : '—'), dir: true },
          { titulo: 'Status', render: (l) => <Etiqueta tom={TOM[l.status]}>{ROTULO[l.status]}</Etiqueta> },
          { titulo: 'Mensagens', render: (l) => <span className="text-xs text-stone-600">{l.mensagens.join('; ')}</span> },
        ]} />
      </Cartao>}
    </div>
  )
}
