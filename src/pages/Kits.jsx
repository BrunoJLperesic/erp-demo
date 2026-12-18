import { useState } from 'react'
import { api } from '../api.js'
import { brl, urlExternaSegura } from '../format.js'
import AssistenteAnuncioKit from '../components/AssistenteAnuncioKit.jsx'
import ModalGerarPacks from '../components/ModalGerarPacks.jsx'
import { Botao, Cabecalho, Cartao, Entrada, Erro, Etiqueta, Marcador, Modal, Selecao, SeletorItem, Tabela, useAcao, useCarregar } from '../ui.jsx'

const KIT_VAZIO = {
  tipo: 'kit',
  sku_kit: '',
  nome_kit: '',
  custo_embalagem: '0',
  custo_operacional: '0',
  qtd_publicada_sem_estoque: '',
  condicao: 'new',
  garantia_dias: '90',
  ativo: true,
  itens: [],
}

export default function Kits() {
  const [busca, setBusca] = useState('')
  const [tipoFiltro, setTipoFiltro] = useState('')
  const [editando, setEditando] = useState(null)
  const [gerandoPacks, setGerandoPacks] = useState(false)
  const [anunciandoKitId, setAnunciandoKitId] = useState(null)
  const lista = useCarregar(() => api.get('/kits', { q: busca, tipo: tipoFiltro }), [busca, tipoFiltro])

  return (
    <>
      <Cabecalho titulo="Kits e Packs" subtitulo="Não têm estoque próprio: o disponível sai das peças e cada venda baixa os componentes automaticamente.">
        <Botao onClick={() => setGerandoPacks(true)}>Gerar packs de um produto</Botao>
        <Botao variante="primario" onClick={() => setEditando({ ...KIT_VAZIO })}>Novo kit</Botao>
      </Cabecalho>
      <Cartao>
        <div className="mb-3 flex flex-wrap gap-3">
          <Entrada
            className="min-w-64 flex-1"
            placeholder="Buscar kit ou pack por SKU ou nome…"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <Selecao
            className="w-44"
            value={tipoFiltro}
            onChange={(e) => setTipoFiltro(e.target.value)}
            vazio="Todos (Kits e Packs)"
            opcoes={[{ valor: 'kit', rotulo: 'Só Kits' }, { valor: 'pack', rotulo: 'Só Packs' }]}
          />
        </div>
        <Erro>{lista.erro}</Erro>
        <Tabela
          linhas={lista.dados}
          aoClicar={setEditando}
          vazio="Nenhum kit ou pack cadastrado."
          colunas={[
            {
              titulo: 'Tipo / SKU',
              render: (k) => (
                <div className="flex items-center gap-2">
                  <Etiqueta tom={k.tipo === 'pack' ? 'amarelo' : 'azul'}>{k.tipo === 'pack' ? 'pack' : 'kit'}</Etiqueta>
                  <span className="font-mono text-xs">{k.sku_kit}</span>
                </div>
              ),
            },
            {
              titulo: 'Nome',
              render: (k) => (
                <div className="flex items-center gap-2.5">
                  {k.imagem_url && (
                    <img src={k.imagem_url} alt="" className="size-8 shrink-0 rounded border border-stone-200 bg-stone-50 object-cover" />
                  )}
                  <span className="font-medium text-tinta">{k.nome_kit}</span>
                </div>
              ),
            },
            { titulo: 'Componentes', render: (k) => k.itens.map((i) => `${i.quantidade}× ${i.sku}`).join(' + ') },
            { titulo: 'Custo', campo: 'custo', dinheiro: true, dir: true },
            {
              titulo: 'Preços ML',
              render: (k) =>
                k.precos?.length ? (
                  <div className="space-y-0.5 text-xs">
                    {k.precos.map((p) => (
                      <div key={p.canal_id}>
                        <span className="text-stone-500">{p.canal.replace('Mercado Livre ', '')}:</span>{' '}
                        <b className="num">{brl(p.preco_venda)}</b>
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs text-stone-400">—</span>
                ),
            },
            { titulo: 'Montáveis', campo: 'disponivel', dir: true, classe: 'font-semibold' },
            {
              titulo: 'Anúncios ML',
              render: (k) =>
                k.anuncios?.length ? (
                  <div className="flex flex-wrap gap-1" onClick={(e) => e.stopPropagation()}>
                    {k.anuncios.map((a) => {
                      const link = urlExternaSegura(a.permalink)
                      return link ? (
                        <a
                          key={a.id}
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100"
                        >
                          {a.id_externo_anuncio} ↗
                        </a>
                      ) : (
                        <Etiqueta key={a.id} tom="verde">{a.id_externo_anuncio}</Etiqueta>
                      )
                    })}
                  </div>
                ) : (
                  <span className="text-xs text-stone-400">Não anunciado</span>
                ),
            },
            {
              titulo: '',
              render: (k) => (
                <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
                  <Botao className="text-xs" variante={k.anuncios?.length ? 'secundario' : 'primario'} onClick={() => setAnunciandoKitId(k.id)}>
                    {k.anuncios?.length ? 'Anunciar / editar' : 'Anunciar'}
                  </Botao>
                </div>
              ),
            },
          ]}
        />
      </Cartao>
      {editando && (
        <FormKit
          inicial={editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={() => {
            setEditando(null)
            lista.recarregar()
          }}
          aoAnunciar={(id) => {
            setEditando(null)
            lista.recarregar()
            setAnunciandoKitId(id)
          }}
        />
      )}
      {gerandoPacks && (
        <ModalGerarPacks
          aoFechar={() => setGerandoPacks(false)}
          aoConcluir={() => lista.recarregar()}
          aoAnunciar={(id) => {
            setGerandoPacks(false)
            lista.recarregar()
            setAnunciandoKitId(id)
          }}
        />
      )}
      {anunciandoKitId && (
        <AssistenteAnuncioKit
          kitId={anunciandoKitId}
          aoFechar={() => setAnunciandoKitId(null)}
          aoSalvarRascunho={() => lista.recarregar()}
          aoPublicar={() => lista.recarregar()}
        />
      )}
    </>
  )
}

function FormKit({ inicial, aoFechar, aoSalvar, aoAnunciar }) {
  const [k, setK] = useState({
    ...KIT_VAZIO,
    ...inicial,
    qtd_publicada_sem_estoque: inicial.qtd_publicada_sem_estoque ?? '',
    garantia_dias: inicial.garantia_dias ?? 90,
  })
  const [executar, ocupado] = useAcao()
  const campo = (nome) => ({ value: k[nome] ?? '', onChange: (e) => setK({ ...k, [nome]: e.target.value }) })

  function adicionar(item) {
    if (k.itens.some((i) => i.produto_id === item.id)) return
    setK({
      ...k,
      itens: [
        ...k.itens,
        {
          produto_id: item.id,
          sku: item.sku,
          nome: item.nome,
          quantidade: k.tipo === 'pack' && k.itens.length === 0 ? 2 : 1,
          disponivel: item.disponivel,
          custo_atual: item.custo,
        },
      ],
    })
  }

  async function salvar(abrirAssistente = false) {
    const corpo = {
      tipo: k.tipo || 'kit',
      sku_kit: k.sku_kit,
      nome_kit: k.nome_kit,
      custo_embalagem: Number(k.custo_embalagem || 0),
      custo_operacional: Number(k.custo_operacional || 0),
      qtd_publicada_sem_estoque: k.qtd_publicada_sem_estoque === '' ? null : Number(k.qtd_publicada_sem_estoque),
      condicao: k.condicao || 'new',
      garantia_dias: k.garantia_dias === '' ? null : Number(k.garantia_dias),
      descricao_anuncio: k.descricao_anuncio ?? null,
      categoria_ml_id: k.categoria_ml_id ?? null,
      ativo: Boolean(k.ativo),
      itens: k.itens.map((i) => ({ produto_id: i.produto_id, quantidade: Number(i.quantidade) })),
    }
    const r = await executar(() => (k.id ? api.put(`/kits/${k.id}`, corpo) : api.post('/kits', corpo)), 'Kit/Pack salvo')
    if (!r) return
    if (abrirAssistente && aoAnunciar) {
      aoAnunciar(r.id)
    } else {
      aoSalvar()
    }
  }

  const custo = k.itens.reduce((s, i) => s + Number(i.custo_atual || 0) * Number(i.quantidade || 0), 0)

  return (
    <Modal
      aberto
      titulo={k.id ? `${k.tipo === 'pack' ? 'Pack' : 'Kit'} ${k.sku_kit}` : 'Novo kit ou pack'}
      aoFechar={aoFechar}
      largura="max-w-3xl"
      rodape={
        <>
          <Botao onClick={aoFechar}>Cancelar</Botao>
          <Botao onClick={() => salvar(true)} disabled={ocupado}>
            Salvar e anunciar
          </Botao>
          <Botao variante="primario" onClick={() => salvar(false)} disabled={ocupado}>
            Salvar
          </Botao>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Selecao
          rotulo="Tipo"
          value={k.tipo || 'kit'}
          onChange={(e) => setK({ ...k, tipo: e.target.value })}
          opcoes={[
            { valor: 'kit', rotulo: 'Kit (peças combinadas)' },
            { valor: 'pack', rotulo: 'Pack (várias un. iguais)' },
          ]}
        />
        <Entrada rotulo="SKU do kit/pack" {...campo('sku_kit')} />
        <Entrada rotulo="Nome" className="col-span-2" {...campo('nome_kit')} />
        <Entrada rotulo="Embalagem (R$)" type="number" step="0.01" {...campo('custo_embalagem')} />
        <Entrada rotulo="ERP custo (R$)" type="number" step="0.01" {...campo('custo_operacional')} />
        <Entrada rotulo="Publicar no ML sem estoque" type="number" {...campo('qtd_publicada_sem_estoque')} dica="Vazio = padrão" />
        <Entrada rotulo="Garantia (dias)" type="number" min="0" {...campo('garantia_dias')} />
        <Selecao
          rotulo="Condição"
          value={k.condicao || 'new'}
          onChange={(e) => setK({ ...k, condicao: e.target.value })}
          opcoes={[{ valor: 'new', rotulo: 'Novo' }, { valor: 'used', rotulo: 'Usado' }]}
        />
        <div className="flex items-end"><Marcador rotulo="Ativo" checked={k.ativo} onChange={(e) => setK({ ...k, ativo: e.target.checked })} /></div>
      </div>
      <h3 className="mb-2 mt-5 text-sm font-semibold text-stone-700">Componentes</h3>
      {!(k.tipo === 'pack' && k.itens.length >= 1) && (
        <SeletorItem apenasProdutos aoEscolher={adicionar} placeholder="Adicionar peça ao kit/pack…" />
      )}
      <div className="mt-3 space-y-2">
        {k.itens.map((i, idx) => (
          <div key={i.produto_id} className="flex items-center gap-3 rounded-md border border-stone-200 px-3 py-2 text-sm">
            <span className="font-mono text-xs text-stone-500">{i.sku}</span>
            <span className="flex-1">{i.nome}</span>
            <span className="text-xs text-stone-500">disp. {i.disponivel}</span>
            <input
              type="number"
              min={k.tipo === 'pack' ? 2 : 1}
              className="w-16 rounded border border-stone-300 px-2 py-1 text-right"
              value={i.quantidade}
              onChange={(e) => setK({ ...k, itens: k.itens.map((x, j) => (j === idx ? { ...x, quantidade: e.target.value } : x)) })}
            />
            <Botao variante="fantasma" onClick={() => setK({ ...k, itens: k.itens.filter((_, j) => j !== idx) })}>✕</Botao>
          </div>
        ))}
      </div>
      <div className="mt-3 text-right text-sm text-stone-600">Custo das peças: <b className="num">{brl(custo)}</b></div>
    </Modal>
  )
}
