import { useEffect, useMemo, useState } from 'react'
import { api } from '../api.js'
import { brl, num, pct } from '../format.js'
import { Botao, Entrada, Erro, Etiqueta, Marcador, Modal, SeletorItem, useAcao, useCarregar } from '../ui.jsx'

const QUANTIDADES_SUGERIDAS = [2, 3, 4, 6, 8, 10, 12]
const MARGENS_ATALHO = [10, 15, 20, 25]

function normalizarSkuLocal(valor) {
  const s = String(valor ?? '').trim()
  if (/^\d+$/.test(s)) return s.padStart(3, '0')
  return s
}

function precoParaMargemPct(custo, comissaoPct, taxaNfPct, margemAlvoPct, embalagem, operacional, frete) {
  const fixos = num(custo) + num(embalagem) + num(operacional) + num(frete)
  const denom = 1 - (num(comissaoPct) + num(taxaNfPct) + num(margemAlvoPct)) / 100
  if (denom <= 0 || fixos <= 0) return null
  return Math.round((fixos / denom) * 100) / 100
}

export default function ModalGerarPacks({ produtoInicial = null, aoFechar, aoConcluir, aoAnunciar }) {
  const [produto, setProduto] = useState(
    produtoInicial
      ? {
          id: produtoInicial.id,
          sku: produtoInicial.sku,
          nome: produtoInicial.nome,
          custo: produtoInicial.custo_atual ?? produtoInicial.custo ?? 0,
          embalagem: produtoInicial.custo_embalagem ?? produtoInicial.embalagem ?? 0,
          custo_operacional: produtoInicial.custo_operacional ?? 0,
          disponivel: produtoInicial.disponivel ?? 0,
          imagem_url: produtoInicial.fotos?.[0]?.url || produtoInicial.imagem_url || null,
        }
      : null,
  )
  const [quantidades, setQuantidades] = useState([2, 4, 6])
  const [qtdCustom, setQtdCustom] = useState('')
  const [embalagem, setEmbalagem] = useState(produtoInicial ? String(produtoInicial.custo_embalagem ?? '0') : '0')
  const [operacional, setOperacional] = useState(produtoInicial ? String(produtoInicial.custo_operacional ?? '0') : '0')
  const [garantiaDias, setGarantiaDias] = useState('90')
  const [margemAlvo, setMargemAlvo] = useState('15')
  const [sobrescrever, setSobrescrever] = useState(false)
  const [canaisSel, setCanaisSel] = useState({})
  const [fretes, setFretes] = useState({})
  const [resultadoLote, setResultadoLote] = useState(null)
  const [executar, ocupado] = useAcao()

  const canaisRes = useCarregar(() => api.get('/canais'))
  const configRes = useCarregar(() => api.get('/configuracoes'))

  const canaisML = useMemo(
    () => (canaisRes.dados || []).filter((c) => c.ativo && c.tipo_conector === 'mercado_livre'),
    [canaisRes.dados],
  )

  const taxaNf = num(configRes.dados?.taxa_nota_fiscal_pct ?? 16)

  useEffect(() => {
    if (!canaisML.length) return
    setCanaisSel((prev) => {
      if (Object.keys(prev).length > 0) return prev
      return Object.fromEntries(canaisML.map((c) => [c.id, true]))
    })
  }, [canaisML])

  function escolherProduto(item) {
    setProduto(item)
    setEmbalagem(String(item.embalagem ?? '0'))
    setOperacional(String(item.custo_operacional ?? '0'))
    setResultadoLote(null)
  }

  function alternarQtd(q) {
    setQuantidades((atual) => (atual.includes(q) ? atual.filter((x) => x !== q) : [...atual, q].sort((a, b) => a - b)))
  }

  function adicionarQtdCustom() {
    const q = parseInt(qtdCustom, 10)
    if (!Number.isInteger(q) || q < 2) return
    if (!quantidades.includes(q)) setQuantidades((atual) => [...atual, q].sort((a, b) => a - b))
    setQtdCustom('')
  }

  const canaisSelecionados = canaisML.filter((c) => canaisSel[c.id])

  const previa = useMemo(() => {
    if (!produto) return []
    const skuBase = normalizarSkuLocal(produto.sku)
    const custoUnit = num(produto.custo)
    const dispUnit = num(produto.disponivel)
    return quantidades.map((q) => {
      const custoPack = custoUnit * q
      const montaveis = Math.max(0, Math.floor(dispUnit / q))
      const precos = canaisSelecionados.map((c) => ({
        canal_id: c.id,
        nome: c.nome,
        preco: precoParaMargemPct(custoPack, c.comissao_pct, taxaNf, margemAlvo, embalagem, operacional, fretes[c.id] || 0),
      }))
      return {
        quantidade: q,
        sku: `${skuBase}-P${q}`,
        nome: `Pack c/ ${q}x ${produto.nome}`,
        custo: custoPack,
        montaveis,
        precos,
      }
    })
  }, [produto, quantidades, canaisSelecionados, taxaNf, margemAlvo, embalagem, operacional, fretes])

  async function gerar() {
    if (!produto || !quantidades.length) return
    const frete_por_canal = {}
    canaisSelecionados.forEach((c) => {
      frete_por_canal[c.id] = Number(fretes[c.id] || 0)
    })
    const corpo = {
      produto_id: produto.id,
      quantidades,
      custo_embalagem: Number(embalagem || 0),
      custo_operacional: Number(operacional || 0),
      garantia_dias: garantiaDias === '' ? null : Number(garantiaDias),
      margem_alvo_pct: Number(margemAlvo || 15),
      canais_ids: canaisSelecionados.map((c) => c.id),
      frete_por_canal,
      sobrescrever_existente: sobrescrever,
    }
    const r = await executar(() => api.post('/kits/packs-lote', corpo), 'Packs processados')
    if (r) {
      setResultadoLote(r)
      aoConcluir?.(r)
    }
  }

  return (
    <Modal
      aberto
      titulo="Gerar packs a partir de um produto"
      aoFechar={aoFechar}
      largura="max-w-4xl"
      rodape={
        <>
          <Botao onClick={aoFechar}>{resultadoLote ? 'Fechar' : 'Cancelar'}</Botao>
          {!resultadoLote && (
            <Botao variante="primario" onClick={gerar} disabled={!produto || !quantidades.length || ocupado}>
              {ocupado ? 'Gerando packs…' : `Gerar ${quantidades.length} pack(s)`}
            </Botao>
          )}
        </>
      }
    >
      <Erro>{canaisRes.erro || configRes.erro}</Erro>
      <div className="space-y-4">
        <div>
          <div className="mb-1 text-xs font-medium text-stone-600">Produto base do estoque</div>
          {produto ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-stone-200 bg-stone-50 px-3 py-2 text-sm">
              <div className="flex items-center gap-3">
                {produto.imagem_url && (
                  <img src={produto.imagem_url} alt="" className="size-10 rounded border border-stone-200 bg-white object-cover" />
                )}
                <div>
                  <div className="font-medium text-tinta">
                    <span className="font-mono text-xs text-stone-500">{produto.sku}</span> {produto.nome}
                  </div>
                  <div className="text-xs text-stone-500">
                    Custo unitário: <b className="num">{brl(produto.custo)}</b> · Disponível no estoque: <b className="num">{produto.disponivel}</b>
                  </div>
                </div>
              </div>
              {!resultadoLote && (
                <Botao variante="fantasma" onClick={() => { setProduto(null); setResultadoLote(null) }}>
                  trocar produto
                </Botao>
              )}
            </div>
          ) : (
            <SeletorItem apenasProdutos aoEscolher={escolherProduto} placeholder="Buscar produto por SKU, nome ou código…" />
          )}
        </div>

        {!resultadoLote ? (
          <>
            <div>
              <div className="mb-1.5 text-xs font-medium text-stone-600">Quantidades de packs para gerar</div>
              <div className="flex flex-wrap items-center gap-2">
                {QUANTIDADES_SUGERIDAS.map((q) => {
                  const ativo = quantidades.includes(q)
                  return (
                    <button
                      key={q}
                      type="button"
                      onClick={() => alternarQtd(q)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold ring-1 transition ${
                        ativo
                          ? 'bg-marca-600 text-white ring-marca-600'
                          : 'bg-white text-stone-700 ring-stone-300 hover:bg-stone-50'
                      }`}
                    >
                      {q}x
                    </button>
                  )
                })}
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="2"
                    placeholder="Outra qtd"
                    value={qtdCustom}
                    onChange={(e) => setQtdCustom(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), adicionarQtdCustom())}
                    className="w-24 rounded-md border border-stone-300 px-2.5 py-1 text-xs outline-none focus:border-marca-500"
                  />
                  <Botao className="text-xs" onClick={adicionarQtdCustom}>+ Adicionar</Botao>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Entrada rotulo="Embalagem do pack (R$)" type="number" step="0.01" min="0" value={embalagem} onChange={(e) => setEmbalagem(e.target.value)} />
              <Entrada rotulo="ERP custo (R$)" type="number" step="0.01" min="0" value={operacional} onChange={(e) => setOperacional(e.target.value)} />
              <Entrada rotulo="Garantia (dias)" type="number" min="0" value={garantiaDias} onChange={(e) => setGarantiaDias(e.target.value)} />
              <div>
                <Entrada rotulo="Margem alvo (%)" type="number" step="0.1" min="0" max="85" value={margemAlvo} onChange={(e) => setMargemAlvo(e.target.value)} />
                <div className="mt-1 flex gap-1">
                  {MARGENS_ATALHO.map((m) => (
                    <button key={m} type="button" onClick={() => setMargemAlvo(String(m))}
                      className={`rounded px-1.5 py-0.5 text-[11px] ${Number(margemAlvo) === m ? 'bg-marca-600 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'}`}>
                      {m}%
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {canaisML.length > 0 && (
              <div className="rounded-lg border border-stone-200 bg-stone-50/70 p-3">
                <div className="mb-2 text-xs font-semibold text-stone-700">
                  Precificar automaticamente para os canais do Mercado Livre (NF {pct(taxaNf, 0)})
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {canaisML.map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-3 rounded-md border border-stone-200 bg-white px-3 py-2">
                      <Marcador
                        rotulo={`${c.nome} (${pct(c.comissao_pct, 0)})`}
                        checked={Boolean(canaisSel[c.id])}
                        onChange={(e) => setCanaisSel({ ...canaisSel, [c.id]: e.target.checked })}
                      />
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-stone-500">Frete R$</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          disabled={!canaisSel[c.id]}
                          value={fretes[c.id] ?? '0'}
                          onChange={(e) => setFretes({ ...fretes, [c.id]: e.target.value })}
                          className="w-20 rounded border border-stone-300 px-2 py-1 text-right text-xs outline-none focus:border-marca-500 disabled:bg-stone-100"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <Marcador
                rotulo="Sobrescrever packs já cadastrados com o mesmo SKU"
                checked={sobrescrever}
                onChange={(e) => setSobrescrever(e.target.checked)}
              />
            </div>

            {produto && previa.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-stone-200">
                <table className="w-full text-xs">
                  <thead className="bg-stone-50 text-left uppercase tracking-wide text-stone-500">
                    <tr>
                      <th className="px-3 py-2">SKU</th>
                      <th className="px-3 py-2">Nome do pack</th>
                      <th className="px-3 py-2 text-right">Custo peças</th>
                      <th className="px-3 py-2 text-right">Montáveis</th>
                      {canaisSelecionados.map((c) => (
                        <th key={c.id} className="px-3 py-2 text-right">{c.nome} ({margemAlvo}%)</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previa.map((item) => (
                      <tr key={item.sku} className="border-t border-stone-100">
                        <td className="px-3 py-2 font-mono font-medium">{item.sku}</td>
                        <td className="px-3 py-2">{item.nome}</td>
                        <td className="num px-3 py-2 text-right">{brl(item.custo)}</td>
                        <td className="num px-3 py-2 text-right font-semibold">{item.montaveis}</td>
                        {item.precos.map((pr) => (
                          <td key={pr.canal_id} className="num px-3 py-2 text-right font-medium text-emerald-700">
                            {pr.preco !== null ? brl(pr.preco) : '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-3">
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              Criados: <b>{resultadoLote.criados.length}</b> · Atualizados: <b>{resultadoLote.atualizados.length}</b> · Ignorados (já existentes): <b>{resultadoLote.ignorados.length}</b>
            </div>
            {[...resultadoLote.criados, ...resultadoLote.atualizados].map((k) => (
              <div key={k.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 px-3 py-2.5 text-sm">
                <div>
                  <div className="font-medium text-tinta">
                    <Etiqueta tom="amarelo">pack</Etiqueta>{' '}
                    <span className="font-mono text-xs text-stone-500">{k.sku_kit}</span> {k.nome_kit}
                  </div>
                  <div className="mt-0.5 text-xs text-stone-500">
                    Custo: <b className="num">{brl(k.custo)}</b> · Montáveis: <b className="num">{k.disponivel}</b>
                    {k.precos?.length > 0 && (
                      <> · {k.precos.map((p) => `${p.canal}: ${brl(p.preco_venda)}`).join(' | ')}</>
                    )}
                  </div>
                </div>
                {aoAnunciar && (
                  <Botao variante="primario" className="text-xs" onClick={() => aoAnunciar(k.id)}>
                    Anunciar agora
                  </Botao>
                )}
              </div>
            ))}
            {resultadoLote.ignorados.length > 0 && (
              <div className="rounded-md bg-stone-50 p-3 text-xs text-stone-600">
                <div className="mb-1 font-semibold">Já cadastrados (mantidos como estavam):</div>
                {resultadoLote.ignorados.map((ig) => (
                  <div key={ig.sku_kit} className="flex items-center justify-between py-1">
                    <span><span className="font-mono">{ig.sku_kit}</span> — {ig.nome_kit}</span>
                    {aoAnunciar && (
                      <Botao variante="fantasma" className="text-xs" onClick={() => aoAnunciar(ig.id)}>
                        Abrir assistente
                      </Botao>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}
