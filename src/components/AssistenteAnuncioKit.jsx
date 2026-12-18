import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { brl, FAIXA_MARGEM, num, pct, urlExternaSegura } from '../format.js'
import { AreaTexto, Botao, Entrada, Erro, Etiqueta, Marcador, Modal, Selecao, useAcao, useAviso, useCarregar } from '../ui.jsx'

const METAS = [10, 15, 20, 25]

export default function AssistenteAnuncioKit({ kitId, aoFechar, aoPublicar, aoSalvarRascunho }) {
  const dadosRes = useCarregar(() => api.get(`/kits/${kitId}/preparar-anuncio`), [kitId])
  const statusML = useCarregar(() => api.get('/marketplace/ml/status'))
  const avisar = useAviso()
  const [executar, ocupado] = useAcao()

  const [titulo, setTitulo] = useState('')
  const [categoriaId, setCategoriaId] = useState('')
  const [categoriasSugeridas, setCategoriasSugeridas] = useState([])
  const [atributosCategoria, setAtributosCategoria] = useState([])
  const [valoresAtributos, setValoresAtributos] = useState({})
  const [buscandoCat, setBuscandoCat] = useState(false)

  const [condicao, setCondicao] = useState('new')
  const [garantiaDias, setGarantiaDias] = useState('90')
  const [marca, setMarca] = useState('')
  const [modelo, setModelo] = useState('')
  const [numeroPeca, setNumeroPeca] = useState('')
  const [gtin, setGtin] = useState('')
  const [semGtin, setSemGtin] = useState(true)
  const [quantidade, setQuantidade] = useState('1')
  const [descricao, setDescricao] = useState('')

  const [fotosSelecionadas, setFotosSelecionadas] = useState([])
  const [urlFotoExtra, setUrlFotoExtra] = useState('')
  const [urlsExtras, setUrlsExtras] = useState([])

  const [canaisForm, setCanaisForm] = useState({})
  const [resultadoPub, setResultadoPub] = useState(null)

  useEffect(() => {
    const d = dadosRes.dados
    if (!d) return
    setTitulo(d.titulo_sugerido || '')
    setCategoriaId(d.kit.categoria_ml_id || '')
    setCondicao(d.kit.condicao || 'new')
    setGarantiaDias(d.kit.garantia_dias ?? 90)
    setMarca(d.marca_sugerida || '')
    setNumeroPeca(d.numero_peca_sugerido || '')
    setQuantidade(String(d.kit.qtd_publicar || 1))
    setDescricao(d.descricao_sugerida || '')
    setFotosSelecionadas((d.fotos || []).filter((f) => f.origem === 'banco' && f.foto_id).slice(0, 10).map((f) => f.foto_id))
    setUrlsExtras((d.fotos || []).filter((f) => f.origem === 'url').map((f) => f.url).slice(0, 10))

    const mapaCanais = {}
    for (const c of d.canais || []) {
      if (c.tipo_conector !== 'mercado_livre') continue
      const precoInicial = c.preco_salvo ?? c.preco_sugerido ?? ''
      mapaCanais[c.canal_id] = {
        ativo: true,
        preco_venda: precoInicial !== '' && precoInicial !== null ? String(precoInicial) : '',
        comissao_pct: String(c.comissao_pct ?? 0),
        frete_venda: String(c.frete_venda ?? 0),
        resultado: c.resultado,
        metas: c.metas || [],
      }
    }
    setCanaisForm(mapaCanais)
  }, [dadosRes.dados])

  useEffect(() => {
    if (!categoriaId || !statusML.dados?.conectado) {
      setAtributosCategoria([])
      return
    }
    const limpo = categoriaId.trim().toUpperCase()
    if (!/^MLB\d+$/i.test(limpo)) return
    let cancelado = false
    api
      .get(`/marketplace/ml/categorias/${limpo}/atributos`)
      .then((attrs) => {
        if (!cancelado) setAtributosCategoria(attrs || [])
      })
      .catch(() => {
        if (!cancelado) setAtributosCategoria([])
      })
    return () => {
      cancelado = true
    }
  }, [categoriaId, statusML.dados?.conectado])

  async function buscarCategorias() {
    if (!titulo.trim()) return
    setBuscandoCat(true)
    try {
      const lista = await api.get('/marketplace/ml/categorias', { q: titulo.trim(), limite: 6 })
      setCategoriasSugeridas(lista || [])
      if (lista?.length && !categoriaId) {
        setCategoriaId(lista[0].id)
      }
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setBuscandoCat(false)
    }
  }

  async function recalcularCanal(canalId, camposAtualizados) {
    const atual = canaisForm[canalId]
    const proximo = { ...atual, ...camposAtualizados }
    setCanaisForm((prev) => ({ ...prev, [canalId]: proximo }))
    const pf = Number(proximo.preco_venda)
    if (!pf || pf <= 0) return
    try {
      const r = await api.post('/precificacao/calcular', {
        canal_id: canalId,
        kit_id: Number(kitId),
        preco_final: pf,
        comissao_pct: proximo.comissao_pct === '' ? null : Number(proximo.comissao_pct),
        frete: Number(proximo.frete_venda || 0),
      })
      setCanaisForm((prev) => ({
        ...prev,
        [canalId]: { ...prev[canalId], resultado: r.resultado, metas: r.metas },
      }))
    } catch {
      // ignora erro transitório de digitação
    }
  }

  function alternarFoto(fotoId) {
    setFotosSelecionadas((prev) => {
      if (prev.includes(fotoId)) return prev.filter((id) => id !== fotoId)
      if (prev.length + urlsExtras.length >= 10) {
        avisar('O Mercado Livre aceita no máximo 10 fotos por anúncio', 'erro')
        return prev
      }
      return [...prev, fotoId]
    })
  }

  function adicionarUrlExtra() {
    const limpo = urlFotoExtra.trim()
    if (!limpo.startsWith('http://') && !limpo.startsWith('https://')) {
      avisar('A URL da imagem deve começar com http:// ou https://', 'erro')
      return
    }
    if (fotosSelecionadas.length + urlsExtras.length >= 10) {
      avisar('O Mercado Livre aceita no máximo 10 fotos por anúncio', 'erro')
      return
    }
    if (!urlsExtras.includes(limpo)) setUrlsExtras([...urlsExtras, limpo])
    setUrlFotoExtra('')
  }

  async function copiarAnuncio() {
    const canaisTexto = (dadosRes.dados?.canais || [])
      .filter((c) => canaisForm[c.canal_id]?.ativo && Number(canaisForm[c.canal_id]?.preco_venda) > 0)
      .map((c) => `${c.nome}: ${brl(canaisForm[c.canal_id].preco_venda)}`)
      .join(' | ')
    const texto = [
      `TÍTULO (${titulo.length}/60): ${titulo}`,
      canaisTexto ? `PREÇOS: ${canaisTexto}` : null,
      '',
      descricao,
    ]
      .filter((l) => l !== null)
      .join('\n')
    try {
      await navigator.clipboard.writeText(texto)
      avisar('Título e descrição copiados para a área de transferência')
    } catch {
      avisar('Não foi possível copiar automaticamente; selecione e copie o texto manualmente', 'erro')
    }
  }

  function montarPrecosEntrada() {
    return Object.entries(canaisForm)
      .filter(([, v]) => v.ativo && Number(v.preco_venda) > 0)
      .map(([cid, v]) => ({
        canal_id: Number(cid),
        preco_venda: Number(v.preco_venda),
        comissao_pct: v.comissao_pct === '' ? null : Number(v.comissao_pct),
        frete_venda: Number(v.frete_venda || 0),
      }))
  }

  async function salvarRascunho() {
    const r = await executar(
      () =>
        api.put(`/kits/${kitId}/rascunho-anuncio`, {
          titulo: titulo.trim() || null,
          descricao_anuncio: descricao,
          categoria_ml_id: categoriaId.trim() || null,
          condicao,
          garantia_dias: garantiaDias === '' ? null : Number(garantiaDias),
          precos: montarPrecosEntrada(),
        }),
      'Rascunho e preços salvos',
    )
    if (r) aoSalvarRascunho?.(r)
  }

  async function publicar() {
    const publicacoes = montarPrecosEntrada()
    if (!publicacoes.length) {
      avisar('Selecione pelo menos um canal do Mercado Livre com preço válido', 'erro')
      return
    }
    if (!categoriaId.trim()) {
      avisar('Informe ou busque a categoria do Mercado Livre (ex.: MLB...)', 'erro')
      return
    }
    const atributos_extras = Object.entries(valoresAtributos)
      .filter(([, val]) => val && String(val).trim())
      .map(([id, val]) => {
        const attrDef = atributosCategoria.find((a) => a.id === id)
        const opt = attrDef?.values?.find((o) => o.id === val || o.name === val)
        return opt ? { id, value_id: opt.id, value_name: opt.name } : { id, value_name: String(val).trim() }
      })

    const corpo = {
      titulo: titulo.trim(),
      categoria_ml_id: categoriaId.trim(),
      condicao,
      garantia_dias: garantiaDias === '' ? null : Number(garantiaDias),
      descricao,
      marca: marca.trim() || null,
      modelo: modelo.trim() || null,
      numero_peca: numeroPeca.trim() || null,
      gtin: gtin.trim() || null,
      sem_gtin: semGtin,
      quantidade: Number(quantidade || 1),
      foto_ids: fotosSelecionadas,
      fotos_urls: urlsExtras,
      atributos_extras,
      publicacoes,
    }
    const r = await executar(() => api.post(`/marketplace/ml/publicar-kit/${kitId}`, corpo), 'Anúncio publicado no Mercado Livre')
    if (r) {
      setResultadoPub(r)
      dadosRes.recarregar()
      aoPublicar?.(r)
    }
  }

  const d = dadosRes.dados
  const conectadoML = Boolean(statusML.dados?.conectado)

  return (
    <Modal
      aberto
      titulo={d ? `Anunciar ${d.kit.tipo === 'pack' ? 'Pack' : 'Kit'} — ${d.kit.sku_kit}` : 'Assistente de anúncio'}
      aoFechar={aoFechar}
      largura="max-w-5xl"
      rodape={
        d && (
          <>
            <Botao onClick={copiarAnuncio}>Copiar anúncio</Botao>
            <Botao onClick={salvarRascunho} disabled={ocupado}>Salvar rascunho e preços</Botao>
            <Botao
              variante="primario"
              onClick={publicar}
              disabled={ocupado || !conectadoML || !titulo.trim() || !categoriaId.trim()}
              title={!conectadoML ? 'Conecte sua conta do Mercado Livre para publicar direto' : ''}
            >
              {ocupado ? 'Publicando…' : 'Publicar no Mercado Livre'}
            </Botao>
          </>
        )
      }
    >
      <Erro>{dadosRes.erro || statusML.erro}</Erro>
      {!d ? (
        <div className="py-10 text-center text-sm text-stone-400">Carregando dados do anúncio…</div>
      ) : (
        <div className="space-y-5">
          {resultadoPub && (
            <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              <div className="font-semibold">Publicação concluída e vinculada para sincronização automática de estoque:</div>
              {resultadoPub.publicados.map((p) => {
                const link = urlExternaSegura(p.permalink)
                return (
                <div key={p.id_anuncio} className="flex flex-wrap items-center justify-between gap-2 rounded bg-white/80 px-3 py-1.5 text-xs">
                  <span>
                    <b>{p.canal}</b> · <span className="font-mono">{p.id_anuncio}</span> · {brl(p.preco)} · Estoque enviado: <b>{p.quantidade}</b>
                    {p.aviso_descricao && <span className="ml-2 text-amber-700">(Aviso na descrição: {p.aviso_descricao})</span>}
                  </span>
                  {link && (
                    <a href={link} target="_blank" rel="noopener noreferrer" className="font-semibold text-marca-700 underline">
                      Abrir anúncio no ML ↗
                    </a>
                  )}
                </div>
                )
              })}
              {resultadoPub.erros?.map((er) => (
                <div key={er.canal_id} className="rounded bg-red-50 px-3 py-1.5 text-xs text-red-700">
                  <b>{er.canal}:</b> {er.erro}
                </div>
              ))}
            </div>
          )}

          {/* Resumo do kit/pack e estoque */}
          <div className="rounded-lg border border-stone-200 bg-stone-50/70 p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Etiqueta tom={d.kit.tipo === 'pack' ? 'amarelo' : 'azul'}>{d.kit.tipo}</Etiqueta>
                <span className="font-mono text-xs text-stone-500">{d.kit.sku_kit}</span>
                <span className="font-semibold text-tinta">{d.kit.nome_kit}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span>Custo peças: <b className="num">{brl(d.kit.custo)}</b></span>
                <span>Montáveis agora: <b className={`num ${d.kit.disponivel <= 0 ? 'text-amber-700' : 'text-emerald-700'}`}>{d.kit.disponivel}</b></span>
                <span>
                  Publicar no ML: <b className="num">{d.kit.qtd_publicar}</b>
                  {d.kit.em_crossdocking && <span className="ml-1 text-amber-700">(crossdocking)</span>}
                </span>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-xs text-stone-600">
              {d.kit.itens.map((it) => (
                <span key={it.produto_id} className="rounded bg-white px-2 py-0.5 ring-1 ring-stone-200">
                  {it.quantidade}× <span className="font-mono">{it.sku}</span> {it.nome} (disp. {it.disponivel})
                </span>
              ))}
            </div>
            {d.canais.some((c) => c.anuncios_vinculados?.length > 0) && (
              <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-2 text-xs">
                <span className="font-medium text-stone-600">Já publicado no ML:</span>
                {d.canais.flatMap((c) =>
                  (c.anuncios_vinculados || []).map((av) => {
                    const link = urlExternaSegura(av.permalink)
                    return (
                    <span key={av.id} className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-emerald-800 ring-1 ring-emerald-200">
                      {c.nome}: <span className="font-mono">{av.id_externo_anuncio}</span>
                      {link && (
                        <a href={link} target="_blank" rel="noopener noreferrer" className="underline">↗</a>
                      )}
                    </span>
                    )
                  }),
                )}
              </div>
            )}
          </div>

          {!conectadoML && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Mercado Livre não conectado nesta conta. Você pode gerar, calcular preços, salvar rascunho e copiar o anúncio agora, ou conectar em <b>Integrações → Mercado Livre</b> para publicar com 1 clique.
            </div>
          )}

          {/* Título e categoria */}
          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-7">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-stone-600">Título do anúncio ({titulo.length}/60)</span>
                <button type="button" onClick={() => setTitulo(d.titulo_sugerido)} className="text-marca-700 hover:underline">
                  Sugerir título
                </button>
              </div>
              <input
                maxLength={60}
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                className="w-full rounded-md border border-stone-300 px-2.5 py-1.5 text-sm outline-none focus:border-marca-500"
              />
            </div>
            <div className="md:col-span-5">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-stone-600">Categoria Mercado Livre</span>
                {conectadoML && (
                  <button type="button" onClick={buscarCategorias} disabled={buscandoCat} className="text-marca-700 hover:underline">
                    {buscandoCat ? 'Buscando…' : 'Buscar categorias no ML'}
                  </button>
                )}
              </div>
              <input
                placeholder="Ex.: MLB1747"
                value={categoriaId}
                onChange={(e) => setCategoriaId(e.target.value.toUpperCase())}
                className="w-full rounded-md border border-stone-300 px-2.5 py-1.5 font-mono text-sm outline-none focus:border-marca-500"
              />
            </div>
          </div>

          {categoriasSugeridas.length > 0 && (
            <div className="flex flex-wrap gap-2 rounded-md border border-stone-200 bg-stone-50 p-2.5">
              <span className="w-full text-xs font-medium text-stone-600">Categorias sugeridas para "{titulo}":</span>
              {categoriasSugeridas.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoriaId(cat.id)}
                  className={`rounded px-2.5 py-1 text-xs ring-1 transition ${
                    categoriaId === cat.id
                      ? 'bg-marca-600 text-white ring-marca-600'
                      : 'bg-white text-stone-700 ring-stone-300 hover:bg-stone-100'
                  }`}
                >
                  <span className="font-mono">{cat.id}</span> · {cat.nome}
                </button>
              ))}
            </div>
          )}

          {/* Dados técnicos do anúncio */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
            <Selecao
              rotulo="Condição"
              value={condicao}
              onChange={(e) => setCondicao(e.target.value)}
              opcoes={[{ valor: 'new', rotulo: 'Novo' }, { valor: 'used', rotulo: 'Usado' }]}
            />
            <Entrada rotulo="Garantia (dias)" type="number" min="0" value={garantiaDias} onChange={(e) => setGarantiaDias(e.target.value)} />
            <Entrada rotulo="Quantidade ML" type="number" min="1" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} />
            <Entrada rotulo="Marca" value={marca} onChange={(e) => setMarca(e.target.value)} />
            <Entrada rotulo="Modelo" placeholder="Opcional" value={modelo} onChange={(e) => setModelo(e.target.value)} />
            <Entrada rotulo="Part Number / MPN" value={numeroPeca} onChange={(e) => setNumeroPeca(e.target.value)} />
          </div>

          <div className="grid items-end gap-3 md:grid-cols-3">
            <Entrada rotulo="Código de barras (GTIN / EAN)" placeholder="Vazio se kit/pack sem EAN" value={gtin} disabled={semGtin} onChange={(e) => setGtin(e.target.value)} />
            <div className="pb-1.5 md:col-span-2">
              <Marcador
                rotulo="Kit/Pack sem GTIN/EAN (envia motivo oficial ao Mercado Livre)"
                checked={semGtin}
                onChange={(e) => setSemGtin(e.target.checked)}
              />
            </div>
          </div>

          {atributosCategoria.filter((a) => !['BRAND', 'MODEL', 'PART_NUMBER', 'GTIN', 'SELLER_SKU', 'ITEM_CONDITION'].includes(a.id)).length > 0 && (
            <div className="rounded-lg border border-stone-200 bg-stone-50/70 p-3">
              <div className="mb-2 text-xs font-semibold text-stone-700">Atributos obrigatórios da categoria {categoriaId}</div>
              <div className="grid gap-3 md:grid-cols-3">
                {atributosCategoria
                  .filter((a) => !['BRAND', 'MODEL', 'PART_NUMBER', 'GTIN', 'SELLER_SKU', 'ITEM_CONDITION'].includes(a.id))
                  .map((attr) =>
                    attr.values?.length ? (
                      <Selecao
                        key={attr.id}
                        rotulo={attr.name}
                        vazio="Selecione…"
                        value={valoresAtributos[attr.id] || ''}
                        onChange={(e) => setValoresAtributos({ ...valoresAtributos, [attr.id]: e.target.value })}
                        opcoes={attr.values.map((v) => ({ valor: v.id, rotulo: v.name }))}
                      />
                    ) : (
                      <Entrada
                        key={attr.id}
                        rotulo={attr.name}
                        value={valoresAtributos[attr.id] || ''}
                        onChange={(e) => setValoresAtributos({ ...valoresAtributos, [attr.id]: e.target.value })}
                      />
                    ),
                  )}
              </div>
            </div>
          )}

          {/* Precificação por canal */}
          <div>
            <h3 className="mb-2 text-sm font-semibold text-stone-700">Precificação e canais do Mercado Livre</h3>
            <div className="grid gap-3 md:grid-cols-2">
              {d.canais
                .filter((c) => c.tipo_conector === 'mercado_livre')
                .map((c) => {
                  const f = canaisForm[c.canal_id] || {}
                  const res = f.resultado
                  const faixa = res ? FAIXA_MARGEM[res.faixa] : null
                  return (
                    <div key={c.canal_id} className={`rounded-lg border p-3 ${f.ativo ? 'border-stone-300 bg-white' : 'border-stone-200 bg-stone-50 opacity-70'}`}>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <Marcador
                          rotulo={<span className="font-semibold">{c.nome}</span>}
                          checked={Boolean(f.ativo)}
                          onChange={(e) => setCanaisForm({ ...canaisForm, [c.canal_id]: { ...f, ativo: e.target.checked } })}
                        />
                        {faixa && <Etiqueta tom={faixa.tom}>{faixa.rotulo}</Etiqueta>}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <Entrada
                          rotulo="Preço (R$)"
                          type="number"
                          step="0.01"
                          value={f.preco_venda ?? ''}
                          onChange={(e) => recalcularCanal(c.canal_id, { preco_venda: e.target.value })}
                        />
                        <Entrada
                          rotulo="Comissão (%)"
                          type="number"
                          step="0.1"
                          value={f.comissao_pct ?? ''}
                          onChange={(e) => recalcularCanal(c.canal_id, { comissao_pct: e.target.value })}
                        />
                        <Entrada
                          rotulo="Frete (R$)"
                          type="number"
                          step="0.01"
                          value={f.frete_venda ?? '0'}
                          onChange={(e) => recalcularCanal(c.canal_id, { frete_venda: e.target.value })}
                        />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {(f.metas || []).filter((m) => METAS.includes(Number(m.meta_pct))).map((m) => (
                          <button
                            key={m.meta_pct}
                            type="button"
                            disabled={m.preco === null}
                            onClick={() => m.preco !== null && recalcularCanal(c.canal_id, { preco_venda: String(m.preco) })}
                            className="rounded bg-stone-100 px-2 py-0.5 text-[11px] text-stone-700 hover:bg-stone-200 disabled:opacity-40"
                          >
                            {Number(m.meta_pct)}%: {m.preco !== null ? brl(m.preco) : '—'}
                          </button>
                        ))}
                      </div>
                      {res && (
                        <div className="mt-2 flex justify-between border-t border-stone-100 pt-2 text-xs text-stone-600">
                          <span>Custo total: <b className="num">{brl(res.custo_total)}</b></span>
                          <span>
                            Margem:{' '}
                            <b className={`num ${num(res.margem_rs) <= 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                              {brl(res.margem_rs)} ({pct(res.margem_pct)})
                            </b>
                          </span>
                        </div>
                      )}
                    </div>
                  )
                })}
            </div>
          </div>

          {/* Descrição */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium text-stone-600">Descrição do anúncio (texto puro)</span>
              <button type="button" onClick={() => setDescricao(d.descricao_gerada)} className="text-marca-700 hover:underline">
                Regerar descrição pelos componentes
              </button>
            </div>
            <AreaTexto rows={7} value={descricao} onChange={(e) => setDescricao(e.target.value)} />
          </div>

          {/* Fotos */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-stone-700">
                Fotos do anúncio ({fotosSelecionadas.length + urlsExtras.length}/10)
              </h3>
              <span className="text-xs text-stone-500">Fotos vindas dos produtos que compõem o kit/pack</span>
            </div>
            {d.fotos.filter((f) => f.origem === 'banco' && f.foto_id).length > 0 ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6">
                {d.fotos
                  .filter((f) => f.origem === 'banco' && f.foto_id)
                  .map((f) => {
                    const sel = fotosSelecionadas.includes(f.foto_id)
                    return (
                      <button
                        key={f.foto_id}
                        type="button"
                        onClick={() => alternarFoto(f.foto_id)}
                        className={`relative overflow-hidden rounded-lg border text-left transition ${
                          sel ? 'border-marca-600 ring-2 ring-marca-500/30' : 'border-stone-200 opacity-55 hover:opacity-90'
                        }`}
                      >
                        <img src={f.url} alt={f.nome_arquivo} className="aspect-square w-full object-cover" />
                        <span className={`absolute right-1.5 top-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${sel ? 'bg-marca-600 text-white' : 'bg-stone-800/70 text-white'}`}>
                          {sel ? '✓' : '+'}
                        </span>
                        <div className="truncate bg-white px-1.5 py-1 text-[10px] text-stone-600">{f.produto_sku}</div>
                      </button>
                    )
                  })}
              </div>
            ) : (
              <div className="rounded-md border border-dashed border-stone-300 bg-stone-50 px-3 py-3 text-xs text-stone-500">
                Nenhuma foto salva nos produtos deste kit/pack. Adicione fotos no cadastro do produto ou informe URLs abaixo.
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <Entrada
                className="min-w-64 flex-1"
                rotulo="Adicionar URL externa de imagem (opcional)"
                placeholder="https://..."
                value={urlFotoExtra}
                onChange={(e) => setUrlFotoExtra(e.target.value)}
              />
              <Botao onClick={adicionarUrlExtra}>+ URL</Botao>
            </div>
            {urlsExtras.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {urlsExtras.map((u) => (
                  <span key={u} className="inline-flex items-center gap-1.5 rounded bg-stone-100 px-2 py-1 text-xs">
                    <span className="max-w-xs truncate">{u}</span>
                    <button type="button" onClick={() => setUrlsExtras(urlsExtras.filter((x) => x !== u))} className="text-red-600">✕</button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
