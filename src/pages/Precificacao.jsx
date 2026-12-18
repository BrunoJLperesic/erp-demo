import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { brl, FAIXA_MARGEM, num, pct } from '../format.js'
import { Abas, Botao, Cabecalho, Cartao, Entrada, Erro, Etiqueta, SeletorItem, Selecao, Tabela, useAcao, useCarregar } from '../ui.jsx'

export function EtiquetaMargem({ faixa }) {
  const f = FAIXA_MARGEM[faixa]
  return f ? <Etiqueta tom={f.tom}>{f.rotulo}</Etiqueta> : null
}

export default function Precificacao() {
  const [aba, setAba] = useState('calculadora')
  const canais = useCarregar(() => api.get('/canais'))
  return (
    <>
      <Cabecalho titulo="Precificação" subtitulo="Mesma conta do seu precificador: comissão + nota fiscal + embalagem + ERP custo + frete." />
      <Abas ativa={aba} onTrocar={setAba} abas={[{ id: 'calculadora', rotulo: 'Calculadora' }, { id: 'precos', rotulo: 'Preços por canal' }, { id: 'canais', rotulo: 'Canais e taxas' }]} />
      <Erro>{canais.erro}</Erro>
      {canais.dados && aba === 'calculadora' && <Calculadora canais={canais.dados} />}
      {canais.dados && aba === 'precos' && <Precos canais={canais.dados} />}
      {canais.dados && aba === 'canais' && <Canais canais={canais.dados} aoSalvar={canais.recarregar} />}
    </>
  )
}

function Calculadora({ canais }) {
  const [item, setItem] = useState(null)
  const [f, setF] = useState({ canal_id: canais[0]?.id, preco_final: '', custo: '', comissao_pct: '', embalagem: '', custo_operacional: '', frete: '0', margem_alvo_rs: '' })
  const [r, setR] = useState(null)
  const [erro, setErro] = useState(null)
  const [executar, ocupado] = useAcao()

  useEffect(() => {
    if (!item && f.custo === '') { setR(null); return undefined }
    const t = setTimeout(async () => {
      try {
        const opcional = (v) => (v === '' ? null : v)
        setR(await api.post('/precificacao/calcular', { canal_id: Number(f.canal_id), produto_id: item?.tipo === 'produto' ? item.id : null,
          kit_id: item?.tipo === 'kit' ? item.id : null, preco_final: f.preco_final || '0', custo: opcional(f.custo),
          comissao_pct: opcional(f.comissao_pct), embalagem: opcional(f.embalagem), custo_operacional: opcional(f.custo_operacional),
          frete: f.frete || '0', margem_alvo_rs: opcional(f.margem_alvo_rs) }))
        setErro(null)
      } catch (e) { setErro(e.message) }
    }, 300)
    return () => clearTimeout(t)
  }, [item, f])

  const res = r?.resultado
  const campo = (n) => ({ value: f[n], onChange: (e) => setF({ ...f, [n]: e.target.value }) })
  async function salvarPreco() {
    await executar(() => api.put('/precificacao/precos', { canal_id: Number(f.canal_id), produto_id: item.tipo === 'produto' ? item.id : null,
      kit_id: item.tipo === 'kit' ? item.id : null, preco_venda: f.preco_final, comissao_pct: f.comissao_pct || null, frete_venda: f.frete || '0' }), 'Preço salvo para o canal')
  }

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Cartao titulo="Parâmetros" className="lg:col-span-2">
        <div className="space-y-3">
          {item
            ? <div className="flex items-center justify-between rounded-md bg-stone-50 px-3 py-2 text-sm"><span><span className="font-mono text-xs text-stone-500">{item.sku}</span> {item.nome}</span><Botao variante="fantasma" onClick={() => setItem(null)}>trocar</Botao></div>
            : <SeletorItem aoEscolher={setItem} placeholder="Produto ou kit (ou simule só com o custo)…" />}
          <div className="grid grid-cols-2 gap-3">
            <Selecao rotulo="Canal" {...campo('canal_id')} opcoes={canais.map((c) => ({ valor: c.id, rotulo: c.nome }))} />
            <Entrada rotulo="Preço final (R$)" type="number" step="0.01" {...campo('preco_final')} />
            <Entrada rotulo="Custo (R$)" type="number" step="0.01" {...campo('custo')} placeholder={r ? String(num(r.parametros.custo).toFixed(2)) : ''} dica="Vazio = custo atual" />
            <Entrada rotulo="Comissão (%)" type="number" step="0.01" {...campo('comissao_pct')} placeholder={r ? String(num(r.parametros.comissao_pct)) : ''} dica="Vazio = padrão do canal" />
            <Entrada rotulo="Embalagem (R$)" type="number" step="0.01" {...campo('embalagem')} placeholder={r ? String(num(r.parametros.embalagem).toFixed(2)) : ''} />
            <Entrada rotulo="ERP custo (R$)" type="number" step="0.01" {...campo('custo_operacional')} placeholder={r ? String(num(r.parametros.custo_operacional).toFixed(2)) : ''} />
            <Entrada rotulo="Frete (R$)" type="number" step="0.01" {...campo('frete')} dica="O valor que o ML informa no anúncio" />
            <Entrada rotulo="Quero lucrar (R$)" type="number" step="0.01" {...campo('margem_alvo_rs')} />
          </div>
          {item && num(f.preco_final) > 0 && <Botao variante="primario" className="w-full" disabled={ocupado} onClick={salvarPreco}>Salvar como preço deste canal</Botao>}
        </div>
      </Cartao>
      <div className="space-y-4 lg:col-span-3">
        <Erro>{erro}</Erro>
        {res ? <>
          <Cartao titulo="Resultado" acoes={<EtiquetaMargem faixa={res.faixa} />}>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div><div className="text-xs text-stone-500">Preço final</div><div className="num text-xl font-semibold">{brl(res.preco_final)}</div>
                <div className="text-xs text-stone-500">{res.markup_pct != null ? `markup ${pct(res.markup_pct)}` : ''}</div></div>
              <div><div className="text-xs text-stone-500">Custo total</div><div className="num text-xl font-semibold">{brl(res.custo_total)}</div></div>
              <div><div className="text-xs text-stone-500">Margem</div>
                <div className={`num text-xl font-semibold ${num(res.margem_rs) <= 0 ? 'text-red-700' : 'text-emerald-700'}`}>{brl(res.margem_rs)}</div>
                <div className="text-xs text-stone-500">{pct(res.margem_pct, 2)} sobre a venda</div></div>
            </div>
            <dl className="mt-4 divide-y divide-stone-100 text-sm">
              {[['Custo da mercadoria', res.custo], [`Comissão (${num(r.parametros.comissao_pct)}%)`, res.comissao_rs], [`Nota fiscal (${num(r.parametros.taxa_nf_pct)}%)`, res.taxa_nf_rs],
                ['Embalagem', res.embalagem], ['ERP custo', res.custo_operacional], ['Frete', res.frete]].map(([rot, v]) => (
                <div key={rot} className="flex justify-between py-1.5"><dt className="text-stone-600">{rot}</dt><dd className="num">{brl(v)}</dd></div>
              ))}
            </dl>
          </Cartao>
          <Cartao titulo="Simulador reverso — preço para cada meta de margem">
            <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
              {r.metas.map((m) => (
                <button key={m.meta_pct} type="button" disabled={!m.preco} onClick={() => setF({ ...f, preco_final: String(m.preco) })}
                  className="rounded-md border border-stone-200 px-2 py-2 text-center hover:border-marca-500 hover:bg-marca-50 disabled:opacity-40">
                  <div className="text-xs text-stone-500">{num(m.meta_pct) === 0 ? 'Equilíbrio' : `${num(m.meta_pct)}%`}</div>
                  <div className="num text-sm font-semibold">{m.preco ? brl(m.preco) : '—'}</div>
                </button>
              ))}
              {r.preco_para_margem_rs && (
                <button type="button" onClick={() => setF({ ...f, preco_final: String(r.preco_para_margem_rs) })}
                  className="rounded-md border border-marca-500 bg-marca-50 px-2 py-2 text-center">
                  <div className="text-xs text-marca-700">Lucro {brl(f.margem_alvo_rs)}</div>
                  <div className="num text-sm font-semibold">{brl(r.preco_para_margem_rs)}</div>
                </button>
              )}
            </div>
          </Cartao>
        </> : <Cartao><p className="py-8 text-center text-sm text-stone-500">Escolha um produto ou digite um custo para calcular.</p></Cartao>}
      </div>
    </div>
  )
}

function Precos({ canais }) {
  const [canal, setCanal] = useState('')
  const [faixa, setFaixa] = useState('')
  const lista = useCarregar(() => api.get('/precificacao/precos', { canal_id: canal, faixa }), [canal, faixa])
  const prejuizos = (lista.dados || []).filter((p) => p.faixa === 'prejuizo').length
  return (
    <Cartao titulo="Margem de cada anúncio pelo custo de hoje" acoes={prejuizos > 0 && <Etiqueta tom="vermelho">{prejuizos} com prejuízo</Etiqueta>}>
      <div className="mb-3 flex gap-3">
        <Selecao className="w-64" value={canal} onChange={(e) => setCanal(e.target.value)} vazio="Todos os canais" opcoes={canais.map((c) => ({ valor: c.id, rotulo: c.nome }))} />
        <Selecao className="w-56" value={faixa} onChange={(e) => setFaixa(e.target.value)} vazio="Todas as margens"
          opcoes={Object.entries(FAIXA_MARGEM).map(([valor, f]) => ({ valor, rotulo: f.rotulo }))} />
      </div>
      <Erro>{lista.erro}</Erro>
      <Tabela linhas={lista.dados} vazio="Nenhum preço cadastrado. Importe o CSV do precificador em Integrações → Importar planilhas."
        colunas={[
          { titulo: 'SKU', render: (p) => <span className="font-mono text-xs">{p.sku}</span> },
          { titulo: 'Item', campo: 'nome' },
          { titulo: 'Canal', campo: 'canal' },
          { titulo: 'Preço', campo: 'preco_venda', dinheiro: true, dir: true },
          { titulo: 'Comissão', render: (p) => pct(p.comissao_pct, 1), dir: true },
          { titulo: 'Frete', campo: 'frete_venda', dinheiro: true, dir: true },
          { titulo: 'Custo total', campo: 'custo_total', dinheiro: true, dir: true },
          { titulo: 'Margem', render: (p) => <span className={num(p.margem_rs) <= 0 ? 'font-semibold text-red-700' : ''}>{brl(p.margem_rs)}</span>, dir: true },
          { titulo: '%', render: (p) => pct(p.margem_pct), dir: true },
          { titulo: '', render: (p) => <EtiquetaMargem faixa={p.faixa} /> },
        ]} />
    </Cartao>
  )
}

function Canais({ canais, aoSalvar }) {
  const [executar] = useAcao()
  const [valores, setValores] = useState(() => Object.fromEntries(canais.map((c) => [c.id, { ...c }])))
  const editar = (id, campo, v) => setValores({ ...valores, [id]: { ...valores[id], [campo]: v } })
  return (
    <Cartao titulo="Comissão e limites de margem por canal">
      <p className="mb-3 text-sm text-stone-500">A taxa de nota fiscal (16%) é única para a empresa e fica em Configurações. A comissão pode ser ajustada anúncio a anúncio nos preços.</p>
      <Tabela linhas={canais}
        colunas={[
          { titulo: 'Canal', campo: 'nome' },
          ...[['comissao_pct', 'Comissão %'], ['margem_minima_pct', 'Margem mínima %'], ['margem_atencao_pct', 'Atenção abaixo de %'], ['margem_alvo_pct', 'Margem alvo %']].map(([campo, titulo]) => ({
            titulo, dir: true, render: (c) => <input type="number" step="0.01" className="w-24 rounded border border-stone-300 px-2 py-1 text-right" value={valores[c.id][campo]} onChange={(e) => editar(c.id, campo, e.target.value)} />,
          })),
          { titulo: '', render: (c) => <Botao onClick={async () => { const r = await executar(() => api.put(`/canais/${c.id}`, valores[c.id]), 'Canal salvo'); if (r) aoSalvar() }}>Salvar</Botao> },
        ]} />
    </Cartao>
  )
}
