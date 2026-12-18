import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api.js'
import { brl, irPara, num } from '../format.js'
import { Abas, Botao, Cabecalho, Cartao, Entrada, Erro, Etiqueta, Marcador, Modal, Selecao, Tabela, useAcao, useAviso, useCarregar } from '../ui.jsx'
import AssistenteAnuncioKit from '../components/AssistenteAnuncioKit.jsx'
import ModalGerarPacks from '../components/ModalGerarPacks.jsx'
import { PlanilhaEstoque } from './Importacao.jsx'

const VAZIO = {
  sku: '', nome: '', marca: '', tipo: '', subtipo_ou_especificacao: '', unidade: 'UN', custo_atual: '0',
  custo_embalagem: '0', custo_operacional: '0', estoque_minimo: 0, qtd_publicada_sem_estoque: '', imagem_url: '',
  ativo: true, aplicacoes: [], codigos: [], fotos: [], videos: [],
}

const MAX_FOTOS = 12
const LIMITE_BYTES = 5 * 1024 * 1024
const ACCEPT_FOTOS = 'image/jpeg,image/png,image/webp,image/gif'

const MAX_VIDEOS = 5
const LIMITE_VIDEO_BYTES = 100 * 1024 * 1024
const ACCEPT_VIDEOS = 'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov'

function formatarTamanho(bytes) {
  if (!bytes && bytes !== 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

async function otimizarImagem(arquivo) {
  if (!arquivo || arquivo.type === 'image/gif') return arquivo
  const url = URL.createObjectURL(arquivo)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = url
    })
    const maxDim = Math.max(img.naturalWidth || 0, img.naturalHeight || 0)
    if (!maxDim || (maxDim <= 1600 && arquivo.size <= 1024 * 1024)) return arquivo

    const escala = maxDim > 1600 ? 1600 / maxDim : 1
    const largura = Math.max(1, Math.round(img.naturalWidth * escala))
    const altura = Math.max(1, Math.round(img.naturalHeight * escala))
    const canvas = document.createElement('canvas')
    canvas.width = largura
    canvas.height = altura
    const ctx = canvas.getContext('2d')
    if (!ctx) return arquivo
    ctx.drawImage(img, 0, 0, largura, altura)

    const gerarBlob = (mime) => new Promise((resolve) => canvas.toBlob(resolve, mime, 0.85))
    let blob = await gerarBlob('image/webp')
    let ext = '.webp'
    if (!blob || blob.type !== 'image/webp') {
      blob = await gerarBlob('image/jpeg')
      ext = '.jpg'
    }
    if (!blob || (maxDim <= 1600 && blob.size >= arquivo.size)) return arquivo
    const base = (arquivo.name || 'foto').replace(/\.[^.]+$/, '')
    return new File([blob], `${base}${ext}`, { type: blob.type })
  } catch {
    return arquivo
  } finally {
    URL.revokeObjectURL(url)
  }
}

function extrairEmbedVideo(url) {
  if (!url) return null
  try {
    const u = new URL(url)
    const host = u.hostname.replace(/^www\./, '').toLowerCase()
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0]
      if (id && /^[A-Za-z0-9_-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      let id = u.searchParams.get('v')
      if (!id) {
        const partes = u.pathname.split('/').filter(Boolean)
        if (['shorts', 'embed', 'live'].includes(partes[0])) id = partes[1]
      }
      if (id && /^[A-Za-z0-9_-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`
    }
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const m = u.pathname.match(/\/(?:video\/)?(\d+)/)
      if (m) return `https://player.vimeo.com/video/${m[1]}`
    }
  } catch {
    return null
  }
  return null
}

function PlayerVideo({ url, titulo }) {
  const [erroVideo, setErroVideo] = useState(false)
  const embed = extrairEmbedVideo(url)

  useEffect(() => {
    setErroVideo(false)
  }, [url])

  if (embed) {
    return (
      <div className="aspect-video w-full overflow-hidden rounded bg-stone-950">
        <iframe
          src={embed}
          title={titulo || 'Vídeo do produto'}
          className="size-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    )
  }

  if (erroVideo) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded border border-stone-200 bg-stone-50 p-4 text-center text-xs text-stone-600">
        <span>Não foi possível reproduzir este vídeo diretamente aqui.</span>
        {url && (url.startsWith('http://') || url.startsWith('https://')) && (
          <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-marca-700 underline">
            Abrir vídeo externo em nova aba ↗
          </a>
        )}
      </div>
    )
  }

  return (
    <video
      src={url}
      controls
      preload="metadata"
      onError={() => setErroVideo(true)}
      className="max-h-64 w-full rounded bg-stone-950"
    />
  )
}

function IconeSemFoto({ className = 'size-5 text-stone-300' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="8.5" cy="10" r="1.5" />
      <path d="m21 16-5-5-6 6-2.5-2.5L3 19" />
    </svg>
  )
}

function IconeVideo({ className = 'size-5 text-stone-400' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
      <rect x="2.5" y="5" width="14" height="14" rx="2" />
      <path d="m16.5 10 5-3v10l-5-3v-4Z" />
    </svg>
  )
}

function Disponivel({ p }) {
  const d = num(p.disponivel)
  if (d < 0) return <span className="font-semibold text-red-700">{d}</span>
  if (d < num(p.estoque_minimo)) return <span className="font-semibold text-marca-700">{d}</span>
  return <span>{d}</span>
}

function LightboxFoto({ fotos, indiceInicial = 0, titulo, aoFechar }) {
  const [indice, setIndice] = useState(indiceInicial)
  const total = fotos?.length || 0

  useEffect(() => {
    setIndice(indiceInicial)
  }, [indiceInicial])

  useEffect(() => {
    const tecla = (e) => {
      if (e.key === 'Escape') aoFechar()
      if (total > 1 && e.key === 'ArrowLeft') setIndice((i) => (i - 1 + total) % total)
      if (total > 1 && e.key === 'ArrowRight') setIndice((i) => (i + 1) % total)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aoFechar, total])

  if (!total) return null
  const atual = fotos[Math.min(indice, total - 1)]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 p-4" onMouseDown={aoFechar}>
      <div className="relative flex max-h-[90vh] max-w-4xl flex-col items-center gap-3 rounded-lg bg-white p-4 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex w-full items-center justify-between gap-4 border-b border-stone-100 pb-2">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-tinta">{titulo || 'Foto do produto'}</div>
            <div className="truncate text-xs text-stone-500">
              {atual.nome_arquivo || 'Imagem'} {total > 1 ? `· ${indice + 1} de ${total}` : ''}
            </div>
          </div>
          <button type="button" onClick={aoFechar} className="text-xl leading-none text-stone-400 hover:text-stone-700" aria-label="Fechar">×</button>
        </div>
        <div className="relative flex items-center justify-center">
          {total > 1 && (
            <Botao variante="secundario" className="mr-2" onClick={() => setIndice((i) => (i - 1 + total) % total)} aria-label="Anterior">←</Botao>
          )}
          <img src={atual.url} alt={atual.nome_arquivo || titulo || 'Foto'} className="max-h-[72vh] max-w-[75vw] rounded object-contain" />
          {total > 1 && (
            <Botao variante="secundario" className="ml-2" onClick={() => setIndice((i) => (i + 1) % total)} aria-label="Próxima">→</Botao>
          )}
        </div>
      </div>
    </div>
  )
}

function ModalVideosProduto({ produto, aoFechar }) {
  if (!produto) return null
  return (
    <Modal aberto titulo={`Vídeos — ${produto.sku} ${produto.nome}`} aoFechar={aoFechar} largura="max-w-3xl"
      rodape={<Botao onClick={aoFechar}>Fechar</Botao>}>
      <div className="space-y-4">
        {produto.videos.map((v) => (
          <div key={v.id} className="overflow-hidden rounded-lg border border-stone-200 bg-white p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-tinta">{v.nome_arquivo}</span>
              <span className="shrink-0 text-xs text-stone-500">
                {v.tipo === 'url' ? 'Link externo' : formatarTamanho(v.tamanho_bytes)}
              </span>
            </div>
            <PlayerVideo url={v.url} titulo={v.nome_arquivo} />
          </div>
        ))}
      </div>
    </Modal>
  )
}

export default function Produtos({ params }) {
  const [busca, setBusca] = useState('')
  const [situacao, setSituacao] = useState(params.situacao || '')
  const [editando, setEditando] = useState(null)
  const [importando, setImportando] = useState(false)
  const [galeria, setGaleria] = useState(null)
  const [videosModal, setVideosModal] = useState(null)
  const [produtoPack, setProdutoPack] = useState(null)
  const [anunciandoKitId, setAnunciandoKitId] = useState(null)
  const [exportando, setExportando] = useState(false)
  const avisar = useAviso()
  const lista = useCarregar(() => api.get('/produtos', { q: busca, situacao }), [busca, situacao])

  async function exportarXlsx() {
    setExportando(true)
    try {
      const d = new Date()
      const hoje = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      await api.baixarArquivo('/produtos/exportar', `produtos_erp_${hoje}.xlsx`)
      avisar('Tabela de produtos exportada (.xlsx)')
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setExportando(false)
    }
  }

  function abrirGaleriaProduto(e, p) {
    const fotos = p.fotos?.length
      ? p.fotos.map((f) => ({ url: f.url, nome_arquivo: f.nome_arquivo }))
      : (p.imagem_url ? [{ url: p.imagem_url, nome_arquivo: p.nome }] : [])
    if (!fotos.length) return
    e.stopPropagation()
    setGaleria({ titulo: `${p.sku} — ${p.nome}`, fotos, indiceInicial: 0 })
  }

  return (
    <>
      <Cabecalho titulo="Produtos" subtitulo="Itens avulsos do catálogo. O estoque só muda por movimentação (entrada, saída, ajuste).">
        <div className="flex flex-wrap gap-2">
          <Botao
            onClick={exportarXlsx}
            disabled={exportando}
            title="Exportar tabela completa com todos os produtos e suas informações (.xlsx)"
          >
            {exportando ? 'Exportando…' : 'Exportar Excel (.xlsx)'}
          </Botao>
          <Botao onClick={() => setImportando(true)}>Cadastrar por tabela (.xlsx / .csv)</Botao>
          <Botao variante="primario" onClick={() => setEditando({ ...VAZIO })}>Novo produto</Botao>
        </div>
      </Cabecalho>
      <Cartao>
        <div className="mb-3 flex flex-wrap gap-3">
          <Entrada className="min-w-64 flex-1" placeholder="Buscar por SKU, nome, marca ou código EAN / Part Number…"
            value={busca} onChange={(e) => setBusca(e.target.value)} />
          <Selecao className="w-56" value={situacao} onChange={(e) => setSituacao(e.target.value)} vazio="Todos"
            opcoes={[{ valor: 'abaixo_minimo', rotulo: 'Abaixo do mínimo' }, { valor: 'negativo', rotulo: 'Estoque negativo' }]} />
        </div>
        <Erro>{lista.erro}</Erro>
        <Tabela linhas={lista.dados?.itens} aoClicar={(p) => setEditando(p)} vazio="Nenhum produto encontrado."
          colunas={[
            { titulo: 'SKU', render: (p) => <span className="font-mono text-xs">{p.sku}</span> },
            {
              titulo: 'Nome',
              render: (p) => {
                const miniatura = p.fotos?.[0]?.url || p.imagem_url
                const qtdFotos = p.fotos?.length || 0
                const qtdVideos = p.videos?.length || 0
                return (
                  <div className="flex items-center gap-3">
                    {miniatura ? (
                      <button
                        type="button"
                        onClick={(e) => abrirGaleriaProduto(e, p)}
                        className="relative block size-10 shrink-0 overflow-hidden rounded border border-stone-200 bg-stone-50 hover:ring-2 hover:ring-marca-500/40"
                        title="Ampliar foto"
                      >
                        <img src={miniatura} alt={p.nome} className="size-full object-cover" />
                        {qtdFotos > 1 && (
                          <span className="absolute bottom-0 right-0 rounded-tl bg-stone-900/75 px-1 text-[10px] font-medium leading-tight text-white">
                            +{qtdFotos - 1}
                          </span>
                        )}
                      </button>
                    ) : (
                      <div className="flex size-10 shrink-0 items-center justify-center rounded border border-dashed border-stone-200 bg-stone-50">
                        <IconeSemFoto />
                      </div>
                    )}
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <span className="font-medium text-tinta">{p.nome}</span>
                      {!p.ativo && <Etiqueta>inativo</Etiqueta>}
                      {qtdVideos > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setVideosModal(p)
                          }}
                          className="inline-flex items-center gap-1 rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-medium text-sky-700 ring-1 ring-inset ring-sky-200 hover:bg-sky-100"
                          title="Assistir vídeos do produto"
                        >
                          ▶ {qtdVideos === 1 ? 'Vídeo' : `${qtdVideos} vídeos`}
                        </button>
                      )}
                    </div>
                  </div>
                )
              },
            },
            { titulo: 'Marca', campo: 'marca' },
            { titulo: 'Custo', campo: 'custo_atual', dinheiro: true, dir: true },
            { titulo: 'Estoque', campo: 'estoque_atual', dir: true },
            { titulo: 'Reservado', campo: 'estoque_reservado', dir: true },
            { titulo: 'Disponível', render: (p) => <Disponivel p={p} />, dir: true },
            { titulo: 'Mínimo', campo: 'estoque_minimo', dir: true },
            {
              titulo: '',
              render: (p) => (
                <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
                  <Botao className="text-xs" onClick={() => setProdutoPack(p)} title="Gerar packs e anunciar no Mercado Livre">
                    Packs
                  </Botao>
                </div>
              ),
            },
          ]} />
        {lista.dados && <div className="mt-2 text-xs text-stone-500">{lista.dados.total} produto(s)</div>}
      </Cartao>
      {editando && (
        <FormProduto
          inicial={editando}
          aoFechar={() => setEditando(null)}
          aoMudarFotos={() => lista.recarregar()}
          aoGerarPack={(prod) => { setEditando(null); setProdutoPack(prod) }}
          aoSalvar={() => { setEditando(null); lista.recarregar() }}
        />
      )}
      {produtoPack && (
        <ModalGerarPacks
          produtoInicial={produtoPack}
          aoFechar={() => setProdutoPack(null)}
          aoAnunciar={(kitId) => {
            setProdutoPack(null)
            setAnunciandoKitId(kitId)
          }}
        />
      )}
      {anunciandoKitId && (
        <AssistenteAnuncioKit
          kitId={anunciandoKitId}
          aoFechar={() => setAnunciandoKitId(null)}
        />
      )}
      {galeria && (
        <LightboxFoto fotos={galeria.fotos} indiceInicial={galeria.indiceInicial} titulo={galeria.titulo} aoFechar={() => setGaleria(null)} />
      )}
      {videosModal && (
        <ModalVideosProduto produto={videosModal} aoFechar={() => setVideosModal(null)} />
      )}
      {importando && (
        <Modal aberto titulo="Cadastrar vários produtos por arquivo de tabela" aoFechar={() => setImportando(false)} largura="max-w-6xl" rodape={<Botao onClick={() => setImportando(false)}>Fechar</Botao>}>
          <PlanilhaEstoque aoConcluir={() => { setImportando(false); lista.recarregar() }} />
        </Modal>
      )}
    </>
  )
}

function FormProduto({ inicial, aoFechar, aoMudarFotos, aoGerarPack, aoSalvar }) {
  const [p, setP] = useState({
    ...VAZIO,
    ...inicial,
    fotos: inicial.fotos || [],
    videos: inicial.videos || [],
    qtd_publicada_sem_estoque: inicial.qtd_publicada_sem_estoque ?? '',
  })
  const [aba, setAba] = useState('dados')
  const [fotosPendentes, setFotosPendentes] = useState([])
  const [videosPendentes, setVideosPendentes] = useState([])
  const [enviandoFoto, setEnviandoFoto] = useState(false)
  const [enviandoVideo, setEnviandoVideo] = useState(false)
  const [arrastando, setArrastando] = useState(false)
  const [arrastandoVideo, setArrastandoVideo] = useState(false)
  const [urlVideoNova, setUrlVideoNova] = useState('')
  const [tituloVideoNovo, setTituloVideoNovo] = useState('')
  const [fotoAmpliada, setFotoAmpliada] = useState(null)
  const [executar, ocupado] = useAcao()
  const avisar = useAviso()
  const inputFotoRef = useRef(null)
  const inputVideoRef = useRef(null)
  const pendentesRef = useRef(fotosPendentes)
  pendentesRef.current = fotosPendentes
  const videosPendentesRef = useRef(videosPendentes)
  videosPendentesRef.current = videosPendentes

  const contatos = useCarregar(() => api.get('/contatos', { categoria: 'fornecedor' }))
  const campo = (nome) => ({ value: p[nome] ?? '', onChange: (e) => setP({ ...p, [nome]: e.target.value }) })
  const editarLista = (lista, i, nome, valor) => setP({ ...p, [lista]: p[lista].map((x, j) => (j === i ? { ...x, [nome]: valor } : x)) })

  useEffect(() => () => {
    pendentesRef.current.forEach((f) => URL.revokeObjectURL(f.previewUrl))
    videosPendentesRef.current.forEach((v) => {
      if (v.tipo === 'arquivo' && v.previewUrl) URL.revokeObjectURL(v.previewUrl)
    })
  }, [])

  const listaFotos = p.id ? (p.fotos || []) : fotosPendentes
  const listaVideos = p.id ? (p.videos || []) : videosPendentes
  const fotoCapaUrl = p.id
    ? (p.fotos?.[0]?.url || p.imagem_url)
    : (fotosPendentes.find((f) => f.principal)?.previewUrl || fotosPendentes[0]?.previewUrl || p.imagem_url || '')
  const urlExterna = p.imagem_url?.startsWith('/api/midia/fotos/') ? '' : (p.imagem_url ?? '')

  const adicionarArquivos = useCallback(async (arquivosBrutos) => {
    const lista = Array.from(arquivosBrutos || []).filter(Boolean)
    if (!lista.length) return

    const atualTotal = p.id ? (p.fotos?.length || 0) : pendentesRef.current.length
    const disponivel = MAX_FOTOS - atualTotal
    if (disponivel <= 0) {
      avisar(`Limite máximo de ${MAX_FOTOS} fotos por produto atingido.`, 'erro')
      return
    }
    const selecionados = lista.slice(0, disponivel)
    if (lista.length > disponivel) {
      avisar(`Apenas ${disponivel} foto(s) adicionada(s): limite de ${MAX_FOTOS} por produto.`, 'erro')
    }

    setEnviandoFoto(true)
    try {
      if (p.id) {
        let ultimoResp = null
        let enviadas = 0
        for (const arq of selecionados) {
          const otimizado = await otimizarImagem(arq)
          if (otimizado.size > LIMITE_BYTES) {
            avisar(`"${arq.name}" excede o limite de 5 MB.`, 'erro')
            continue
          }
          try {
            ultimoResp = await api.enviarArquivo(`/produtos/${p.id}/fotos`, otimizado)
            enviadas += 1
          } catch (err) {
            avisar(err.message, 'erro')
          }
        }
        if (ultimoResp) {
          setP((ant) => ({ ...ant, imagem_url: ultimoResp.imagem_url, fotos: ultimoResp.fotos }))
          aoMudarFotos?.()
          if (enviadas > 0) avisar(`${enviadas} foto(s) adicionada(s)`)
        }
      } else {
        const novas = []
        for (const arq of selecionados) {
          const otimizado = await otimizarImagem(arq)
          if (otimizado.size > LIMITE_BYTES) {
            avisar(`"${arq.name}" excede o limite de 5 MB.`, 'erro')
            continue
          }
          novas.push({
            idLocal: `${Date.now()}-${Math.random()}`,
            arquivo: otimizado,
            previewUrl: URL.createObjectURL(otimizado),
            nome_arquivo: otimizado.name,
            tamanho_bytes: otimizado.size,
            principal: pendentesRef.current.length === 0 && novas.length === 0,
          })
        }
        if (novas.length) {
          setFotosPendentes((ant) => [...ant, ...novas])
          avisar(`${novas.length} foto(s) pronta(s) para envio ao salvar`)
        }
      }
    } finally {
      setEnviandoFoto(false)
    }
  }, [p.id, p.fotos?.length, avisar, aoMudarFotos])

  const adicionarArquivosVideo = useCallback(async (arquivosBrutos) => {
    const lista = Array.from(arquivosBrutos || []).filter(Boolean)
    if (!lista.length) return

    const atualTotal = p.id ? (p.videos?.length || 0) : videosPendentesRef.current.length
    const disponivel = MAX_VIDEOS - atualTotal
    if (disponivel <= 0) {
      avisar(`Limite máximo de ${MAX_VIDEOS} vídeos por produto atingido.`, 'erro')
      return
    }
    const selecionados = lista.slice(0, disponivel)
    if (lista.length > disponivel) {
      avisar(`Apenas ${disponivel} vídeo(s) adicionado(s): limite de ${MAX_VIDEOS} por produto.`, 'erro')
    }

    setEnviandoVideo(true)
    try {
      if (p.id) {
        let ultimoResp = null
        let enviados = 0
        for (const arq of selecionados) {
          if (arq.size > LIMITE_VIDEO_BYTES) {
            avisar(`"${arq.name}" excede o limite de 100 MB.`, 'erro')
            continue
          }
          try {
            ultimoResp = await api.enviarArquivo(`/produtos/${p.id}/videos`, arq)
            enviados += 1
          } catch (err) {
            avisar(err.message, 'erro')
          }
        }
        if (ultimoResp) {
          setP((ant) => ({ ...ant, videos: ultimoResp.videos }))
          aoMudarFotos?.()
          if (enviados > 0) avisar(`${enviados} vídeo(s) adicionado(s)`)
        }
      } else {
        const novos = []
        for (const arq of selecionados) {
          if (arq.size > LIMITE_VIDEO_BYTES) {
            avisar(`"${arq.name}" excede o limite de 100 MB.`, 'erro')
            continue
          }
          novos.push({
            idLocal: `${Date.now()}-${Math.random()}`,
            tipo: 'arquivo',
            arquivo: arq,
            previewUrl: URL.createObjectURL(arq),
            nome_arquivo: arq.name,
            tamanho_bytes: arq.size,
          })
        }
        if (novos.length) {
          setVideosPendentes((ant) => [...ant, ...novos])
          avisar(`${novos.length} vídeo(s) pronto(s) para envio ao salvar`)
        }
      }
    } finally {
      setEnviandoVideo(false)
    }
  }, [p.id, p.videos?.length, avisar, aoMudarFotos])

  async function adicionarVideoUrl() {
    const url = urlVideoNova.trim()
    const titulo = tituloVideoNovo.trim()
    if (!url) return
    if (!/^https?:\/\//i.test(url)) {
      avisar('A URL do vídeo deve começar com http:// ou https://', 'erro')
      return
    }
    const atualTotal = p.id ? (p.videos?.length || 0) : videosPendentes.length
    if (atualTotal >= MAX_VIDEOS) {
      avisar(`Limite máximo de ${MAX_VIDEOS} vídeos por produto atingido.`, 'erro')
      return
    }

    if (p.id) {
      const r = await executar(
        () => api.post(`/produtos/${p.id}/videos/url`, { url, titulo: titulo || null }),
        'Vídeo adicionado',
      )
      if (r) {
        setP((ant) => ({ ...ant, videos: r.videos }))
        setUrlVideoNova('')
        setTituloVideoNovo('')
        aoMudarFotos?.()
      }
    } else {
      setVideosPendentes((ant) => [
        ...ant,
        {
          idLocal: `${Date.now()}-${Math.random()}`,
          tipo: 'url',
          url,
          titulo: titulo || null,
          nome_arquivo: titulo || url,
        },
      ])
      setUrlVideoNova('')
      setTituloVideoNovo('')
      avisar('Link de vídeo pronto para envio ao salvar')
    }
  }

  async function removerVideo(video) {
    if (!p.id) {
      if (video.tipo === 'arquivo' && video.previewUrl) URL.revokeObjectURL(video.previewUrl)
      setVideosPendentes((ant) => ant.filter((v) => v.idLocal !== video.idLocal))
      return
    }
    const r = await executar(() => api.del(`/produtos/${p.id}/videos/${video.id}`), 'Vídeo removido')
    if (r) {
      setP((ant) => ({ ...ant, videos: r.videos }))
      aoMudarFotos?.()
    }
  }

  useEffect(() => {
    if (aba !== 'fotos') return undefined
    const aoColar = (e) => {
      const itens = Array.from(e.clipboardData?.items || [])
      const arquivos = itens
        .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
        .map((item) => item.getAsFile())
        .filter(Boolean)
      if (arquivos.length) {
        e.preventDefault()
        adicionarArquivos(arquivos)
      }
    }
    window.addEventListener('paste', aoColar)
    return () => window.removeEventListener('paste', aoColar)
  }, [aba, adicionarArquivos])

  async function definirPrincipal(foto) {
    if (!p.id) {
      setFotosPendentes((ant) => ant.map((f) => ({ ...f, principal: f.idLocal === foto.idLocal })))
      return
    }
    const r = await executar(() => api.put(`/produtos/${p.id}/fotos/${foto.id}/principal`, {}), 'Foto principal atualizada')
    if (r) {
      setP((ant) => ({ ...ant, imagem_url: r.imagem_url, fotos: r.fotos }))
      aoMudarFotos?.()
    }
  }

  async function moverFoto(idx, direcao) {
    const destino = idx + direcao
    if (destino < 0 || destino >= listaFotos.length) return
    if (!p.id) {
      setFotosPendentes((ant) => {
        const copia = [...ant]
        const [item] = copia.splice(idx, 1)
        copia.splice(destino, 0, item)
        return copia
      })
      return
    }
    const ids = p.fotos.map((f) => f.id)
    const [item] = ids.splice(idx, 1)
    ids.splice(destino, 0, item)
    const r = await executar(() => api.put(`/produtos/${p.id}/fotos/ordem`, { foto_ids: ids }))
    if (r) {
      setP((ant) => ({ ...ant, imagem_url: r.imagem_url, fotos: r.fotos }))
      aoMudarFotos?.()
    }
  }

  async function removerFoto(foto) {
    if (!p.id) {
      URL.revokeObjectURL(foto.previewUrl)
      setFotosPendentes((ant) => {
        const restantes = ant.filter((f) => f.idLocal !== foto.idLocal)
        if (foto.principal && restantes.length && !restantes.some((f) => f.principal)) {
          restantes[0] = { ...restantes[0], principal: true }
        }
        return restantes
      })
      return
    }
    const r = await executar(() => api.del(`/produtos/${p.id}/fotos/${foto.id}`), 'Foto removida')
    if (r) {
      setP((ant) => ({ ...ant, imagem_url: r.imagem_url, fotos: r.fotos }))
      aoMudarFotos?.()
    }
  }

  async function salvar() {
    const { fotos: _fotosIgnoradas, videos: _videosIgnorados, ...dadosProduto } = p
    const corpo = {
      ...dadosProduto,
      estoque_minimo: Number(p.estoque_minimo) || 0,
      qtd_publicada_sem_estoque: p.qtd_publicada_sem_estoque === '' ? null : Number(p.qtd_publicada_sem_estoque),
      aplicacoes: p.aplicacoes.map((a) => ({ ...a, ano_inicio: a.ano_inicio ? Number(a.ano_inicio) : null, ano_fim: a.ano_fim ? Number(a.ano_fim) : null })),
      codigos: p.codigos.map((c) => ({ ...c, contato_id: c.contato_id ? Number(c.contato_id) : null })),
    }
    if (p.id) {
      const r = await executar(() => api.put(`/produtos/${p.id}`, corpo), 'Produto salvo')
      if (r) aoSalvar()
      return
    }

    const criado = await executar(() => api.post('/produtos', corpo))
    if (!criado) return

    if (!fotosPendentes.length && !videosPendentes.length) {
      avisar('Produto salvo')
      aoSalvar()
      return
    }

    setEnviandoFoto(fotosPendentes.length > 0)
    setEnviandoVideo(videosPendentes.length > 0)
    const fotosRestantes = []
    const videosRestantes = []
    let atualizado = criado
    let erroMidia = null
    try {
      for (const item of fotosPendentes) {
        try {
          const resp = await api.enviarArquivo(
            `/produtos/${criado.id}/fotos`,
            item.arquivo,
            item.principal ? { principal: 'true' } : {},
          )
          URL.revokeObjectURL(item.previewUrl)
          atualizado = { ...atualizado, imagem_url: resp.imagem_url, fotos: resp.fotos }
        } catch (err) {
          erroMidia = erroMidia || err.message
          fotosRestantes.push(item)
        }
      }
      for (const v of videosPendentes) {
        try {
          const resp = v.tipo === 'url'
            ? await api.post(`/produtos/${criado.id}/videos/url`, { url: v.url, titulo: v.titulo })
            : await api.enviarArquivo(`/produtos/${criado.id}/videos`, v.arquivo)
          if (v.tipo === 'arquivo' && v.previewUrl) URL.revokeObjectURL(v.previewUrl)
          atualizado = { ...atualizado, videos: resp.videos }
        } catch (err) {
          erroMidia = erroMidia || err.message
          videosRestantes.push(v)
        }
      }
    } finally {
      setEnviandoFoto(false)
      setEnviandoVideo(false)
    }

    aoMudarFotos?.()
    if (erroMidia) {
      setP({ ...VAZIO, ...atualizado, qtd_publicada_sem_estoque: atualizado.qtd_publicada_sem_estoque ?? '' })
      setFotosPendentes(fotosRestantes)
      setVideosPendentes(videosRestantes)
      avisar(`Produto criado, mas houve erro ao enviar mídia: ${erroMidia}`, 'erro')
      return
    }
    avisar('Produto e mídias salvos')
    aoSalvar()
  }

  const enviandoMidia = enviandoFoto || enviandoVideo

  return (
    <Modal aberto titulo={p.id ? `Produto ${p.sku}` : 'Novo produto'} aoFechar={aoFechar} largura="max-w-3xl"
      rodape={<>
        {p.id && <Botao variante="fantasma" onClick={() => irPara('estoque', { produto_id: p.id })}>Ver extrato</Botao>}
        {p.id && aoGerarPack && <Botao onClick={() => aoGerarPack(p)}>Anunciar em pack</Botao>}
        <Botao onClick={aoFechar}>Cancelar</Botao>
        <Botao variante="primario" onClick={salvar} disabled={ocupado || enviandoMidia}>
          {enviandoMidia ? 'Enviando mídias…' : 'Salvar'}
        </Botao>
      </>}>
      <input
        ref={inputFotoRef}
        type="file"
        accept={ACCEPT_FOTOS}
        multiple
        className="hidden"
        onChange={(e) => {
          adicionarArquivos(e.target.files)
          e.target.value = ''
        }}
      />
      <input
        ref={inputVideoRef}
        type="file"
        accept={ACCEPT_VIDEOS}
        multiple
        className="hidden"
        onChange={(e) => {
          adicionarArquivosVideo(e.target.files)
          e.target.value = ''
        }}
      />
      <Abas ativa={aba} onTrocar={setAba} abas={[
        { id: 'dados', rotulo: 'Dados' },
        { id: 'fotos', rotulo: `Fotos (${listaFotos.length})` },
        { id: 'videos', rotulo: `Vídeos (${listaVideos.length})` },
        { id: 'aplicacoes', rotulo: `Compatibilidade (${p.aplicacoes.length})` },
        { id: 'codigos', rotulo: `Códigos equivalentes (${p.codigos.length})` },
      ]} />
      {aba === 'dados' && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Entrada rotulo="SKU" {...campo('sku')} dica="Números ganham zeros: 9 → 009" />
          <Entrada rotulo="Nome" className="col-span-2 md:col-span-3" {...campo('nome')} />
          <Entrada rotulo="Marca" {...campo('marca')} />
          <Entrada rotulo="Tipo" {...campo('tipo')} />
          <Entrada rotulo="Subtipo / especificação" className="col-span-2" {...campo('subtipo_ou_especificacao')} />
          <Entrada rotulo="Custo (última compra)" type="number" step="0.01" {...campo('custo_atual')} />
          <Entrada rotulo="Embalagem (R$)" type="number" step="0.01" {...campo('custo_embalagem')} />
          <Entrada rotulo="ERP custo (R$)" type="number" step="0.01" {...campo('custo_operacional')} dica="Custo do sistema diluído" />
          <Entrada rotulo="Unidade" {...campo('unidade')} />
          <Entrada rotulo="Estoque mínimo" type="number" {...campo('estoque_minimo')} />
          <Entrada rotulo="Publicar no ML sem estoque" type="number" {...campo('qtd_publicada_sem_estoque')} dica="Vazio = padrão (10)" />
          <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-md border border-stone-200 bg-stone-50/70 px-3 py-2 md:col-span-4">
            <div className="flex items-center gap-3">
              {fotoCapaUrl ? (
                <img src={fotoCapaUrl} alt={p.nome || 'Foto'} className="size-12 rounded border border-stone-200 bg-white object-cover" />
              ) : (
                <div className="flex size-12 items-center justify-center rounded border border-dashed border-stone-300 bg-white">
                  <IconeSemFoto className="size-6 text-stone-300" />
                </div>
              )}
              <div>
                <div className="text-xs font-medium text-stone-700">
                  {listaFotos.length > 0
                    ? `${listaFotos.length} foto(s)`
                    : (urlExterna ? 'Foto por URL externa' : 'Nenhuma foto')}
                  {' · '}
                  {listaVideos.length > 0 ? `${listaVideos.length} vídeo(s)` : 'nenhum vídeo'}
                </div>
                <div className="text-xs text-stone-500">Fotos até 5 MB · Vídeos MP4/WebM/MOV até 100 MB ou link</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Botao onClick={() => inputFotoRef.current?.click()} disabled={enviandoFoto || listaFotos.length >= MAX_FOTOS}>
                + Adicionar foto
              </Botao>
              <Botao onClick={() => inputVideoRef.current?.click()} disabled={enviandoVideo || listaVideos.length >= MAX_VIDEOS}>
                + Adicionar vídeo
              </Botao>
              <Botao variante="fantasma" onClick={() => setAba('fotos')}>Fotos</Botao>
              <Botao variante="fantasma" onClick={() => setAba('videos')}>Vídeos</Botao>
            </div>
          </div>
          <div className="col-span-2 flex items-end md:col-span-4"><Marcador rotulo="Ativo" checked={p.ativo} onChange={(e) => setP({ ...p, ativo: e.target.checked })} /></div>
          {p.id && (
            <div className="col-span-2 rounded-md bg-stone-50 px-3 py-2 text-sm text-stone-600 md:col-span-4">
              Estoque <b>{p.estoque_atual}</b> · reservado <b>{p.estoque_reservado}</b> · disponível <b>{p.disponivel}</b> · custo atual <b>{brl(p.custo_atual)}</b>.
              Para mudar o saldo use <a className="text-marca-700 underline" href={`#/estoque?produto_id=${p.id}`}>Movimentações</a>.
            </div>
          )}
        </div>
      )}
      {aba === 'fotos' && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setArrastando(true) }}
            onDragLeave={() => setArrastando(false)}
            onDrop={(e) => {
              e.preventDefault()
              setArrastando(false)
              adicionarArquivos(e.dataTransfer?.files)
            }}
            className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center transition ${
              arrastando ? 'border-marca-500 bg-marca-50/60' : 'border-stone-300 bg-stone-50/60'
            }`}
          >
            <IconeSemFoto className="size-8 text-stone-400" />
            <div className="text-sm text-stone-700">
              Arraste as fotos aqui, cole com <kbd className="rounded border border-stone-300 bg-white px-1.5 py-0.5 font-mono text-xs">Ctrl+V</kbd> ou
            </div>
            <Botao variante="primario" onClick={() => inputFotoRef.current?.click()} disabled={enviandoFoto || listaFotos.length >= MAX_FOTOS}>
              {enviandoFoto ? 'Enviando…' : 'Selecionar imagens do computador'}
            </Botao>
            <div className="text-xs text-stone-500">
              JPG, PNG, WebP ou GIF · até 5 MB por foto · máx. {MAX_FOTOS} fotos por produto
              {!p.id && ' · serão enviadas ao salvar o produto'}
            </div>
          </div>

          {listaFotos.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {listaFotos.map((f, idx) => {
                const src = p.id ? f.url : f.previewUrl
                const key = p.id ? f.id : f.idLocal
                return (
                  <div key={key} className={`flex flex-col overflow-hidden rounded-lg border bg-white ${f.principal ? 'border-marca-500 ring-1 ring-marca-500/30' : 'border-stone-200'}`}>
                    <button
                      type="button"
                      onClick={() => setFotoAmpliada(idx)}
                      className="relative aspect-square w-full overflow-hidden bg-stone-100"
                      title="Ampliar foto"
                    >
                      <img src={src} alt={f.nome_arquivo} className="size-full object-cover transition hover:scale-105" />
                      {f.principal && (
                        <span className="absolute left-1.5 top-1.5 rounded bg-marca-600 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow">
                          Principal
                        </span>
                      )}
                    </button>
                    <div className="flex flex-1 flex-col justify-between gap-2 p-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-stone-700" title={f.nome_arquivo}>{f.nome_arquivo}</div>
                        <div className="text-[11px] text-stone-400">{formatarTamanho(f.tamanho_bytes)}</div>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex gap-1">
                          <button type="button" onClick={() => moverFoto(idx, -1)} disabled={idx === 0 || ocupado}
                            className="rounded border border-stone-200 px-1.5 py-0.5 text-xs text-stone-600 hover:bg-stone-100 disabled:opacity-30"
                            title="Mover para esquerda">←</button>
                          <button type="button" onClick={() => moverFoto(idx, 1)} disabled={idx === listaFotos.length - 1 || ocupado}
                            className="rounded border border-stone-200 px-1.5 py-0.5 text-xs text-stone-600 hover:bg-stone-100 disabled:opacity-30"
                            title="Mover para direita">→</button>
                        </div>
                        <div className="flex items-center gap-1">
                          {!f.principal && (
                            <button type="button" onClick={() => definirPrincipal(f)} disabled={ocupado}
                              className="rounded border border-marca-200 bg-marca-50 px-1.5 py-0.5 text-[11px] font-medium text-marca-700 hover:bg-marca-100">
                              Principal
                            </button>
                          )}
                          <button type="button" onClick={() => removerFoto(f)} disabled={ocupado}
                            className="rounded px-1.5 py-0.5 text-xs text-red-600 hover:bg-red-50"
                            title="Remover foto">✕</button>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <div className="border-t border-stone-100 pt-3">
            <Entrada
              rotulo="Ou informar URL externa de imagem (opcional)"
              placeholder="https://..."
              value={urlExterna}
              onChange={(e) => setP({ ...p, imagem_url: e.target.value })}
              dica="Útil caso a imagem já esteja hospedada em um servidor externo."
            />
          </div>
        </div>
      )}
      {aba === 'videos' && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setArrastandoVideo(true) }}
            onDragLeave={() => setArrastandoVideo(false)}
            onDrop={(e) => {
              e.preventDefault()
              setArrastandoVideo(false)
              adicionarArquivosVideo(e.dataTransfer?.files)
            }}
            className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center transition ${
              arrastandoVideo ? 'border-marca-500 bg-marca-50/60' : 'border-stone-300 bg-stone-50/60'
            }`}
          >
            <IconeVideo className="size-8 text-stone-400" />
            <div className="text-sm text-stone-700">Arraste os vídeos aqui ou</div>
            <Botao variante="primario" onClick={() => inputVideoRef.current?.click()} disabled={enviandoVideo || listaVideos.length >= MAX_VIDEOS}>
              {enviandoVideo ? 'Enviando vídeo…' : 'Selecionar vídeo do computador'}
            </Botao>
            <div className="text-xs text-stone-500">
              MP4, WebM ou MOV · até 100 MB por vídeo · máx. {MAX_VIDEOS} vídeos por produto
              {!p.id && ' · serão enviados ao salvar o produto'}
            </div>
          </div>

          <div className="grid grid-cols-1 items-end gap-2 rounded-lg border border-stone-200 bg-stone-50/60 p-3 md:grid-cols-12">
            <Entrada
              rotulo="Ou adicionar vídeo por URL"
              placeholder="https://youtube.com/... ou link direto .mp4"
              className="md:col-span-6"
              value={urlVideoNova}
              onChange={(e) => setUrlVideoNova(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  adicionarVideoUrl()
                }
              }}
            />
            <Entrada
              rotulo="Título (opcional)"
              placeholder="Ex.: Demonstração da peça"
              className="md:col-span-4"
              value={tituloVideoNovo}
              onChange={(e) => setTituloVideoNovo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  adicionarVideoUrl()
                }
              }}
            />
            <Botao
              className="md:col-span-2"
              onClick={adicionarVideoUrl}
              disabled={!urlVideoNova.trim() || ocupado || listaVideos.length >= MAX_VIDEOS}
            >
              Adicionar URL
            </Botao>
          </div>

          {listaVideos.length > 0 && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {listaVideos.map((v) => {
                const key = p.id ? v.id : v.idLocal
                const src = p.id ? v.url : (v.tipo === 'url' ? v.url : v.previewUrl)
                return (
                  <div key={key} className="flex flex-col gap-2 overflow-hidden rounded-lg border border-stone-200 bg-white p-3">
                    <PlayerVideo url={src} titulo={v.nome_arquivo} />
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-stone-700" title={v.nome_arquivo}>{v.nome_arquivo}</div>
                        <div className="flex items-center gap-2 text-[11px] text-stone-400">
                          <span>{v.tipo === 'url' ? 'Link externo' : formatarTamanho(v.tamanho_bytes)}</span>
                          {src && (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('/api/')) && (
                            <a href={src} target="_blank" rel="noopener noreferrer" className="text-marca-700 hover:underline">
                              Abrir ↗
                            </a>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removerVideo(v)}
                        disabled={ocupado}
                        className="shrink-0 rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                        title="Remover vídeo"
                      >
                        ✕ Remover
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
      {aba === 'aplicacoes' && (
        <div className="space-y-2">
          {p.aplicacoes.map((a, i) => (
            <div key={i} className="grid grid-cols-12 items-end gap-2">
              <Entrada rotulo={i === 0 ? 'Marca / Sistema' : null} className="col-span-2" value={a.montadora} onChange={(e) => editarLista('aplicacoes', i, 'montadora', e.target.value)} />
              <Entrada rotulo={i === 0 ? 'Dispositivo / Linha' : null} className="col-span-3" value={a.modelo} onChange={(e) => editarLista('aplicacoes', i, 'modelo', e.target.value)} />
              <Entrada rotulo={i === 0 ? 'Ano de' : null} className="col-span-2" type="number" value={a.ano_inicio ?? ''} onChange={(e) => editarLista('aplicacoes', i, 'ano_inicio', e.target.value)} />
              <Entrada rotulo={i === 0 ? 'Ano até' : null} className="col-span-2" type="number" value={a.ano_fim ?? ''} onChange={(e) => editarLista('aplicacoes', i, 'ano_fim', e.target.value)} />
              <Entrada rotulo={i === 0 ? 'Conexão / Obs.' : null} className="col-span-2" value={a.motor ?? ''} onChange={(e) => editarLista('aplicacoes', i, 'motor', e.target.value)} />
              <Botao variante="fantasma" className="col-span-1" onClick={() => setP({ ...p, aplicacoes: p.aplicacoes.filter((_, j) => j !== i) })}>✕</Botao>
            </div>
          ))}
          <Botao onClick={() => setP({ ...p, aplicacoes: [...p.aplicacoes, { montadora: '', modelo: '', ano_inicio: '', ano_fim: '', motor: '' }] })}>+ Compatibilidade</Botao>
        </div>
      )}
      {aba === 'codigos' && (
        <div className="space-y-2">
          {p.codigos.map((c, i) => (
            <div key={i} className="grid grid-cols-12 items-end gap-2">
              <Selecao rotulo={i === 0 ? 'Tipo' : null} className="col-span-3" value={c.tipo} onChange={(e) => editarLista('codigos', i, 'tipo', e.target.value)}
                opcoes={[{ valor: 'oem', rotulo: 'Part Number / EAN' }, { valor: 'fabricante', rotulo: 'Fabricante' }, { valor: 'fornecedor', rotulo: 'Fornecedor' }]} />
              <Entrada rotulo={i === 0 ? 'Código' : null} className="col-span-4" value={c.codigo} onChange={(e) => editarLista('codigos', i, 'codigo', e.target.value)} />
              <Selecao rotulo={i === 0 ? 'Fornecedor' : null} className="col-span-4" value={c.contato_id ?? ''} vazio="—" disabled={c.tipo !== 'fornecedor'}
                onChange={(e) => editarLista('codigos', i, 'contato_id', e.target.value)}
                opcoes={(contatos.dados || []).map((x) => ({ valor: x.id, rotulo: x.nome_fantasia }))} />
              <Botao variante="fantasma" className="col-span-1" onClick={() => setP({ ...p, codigos: p.codigos.filter((_, j) => j !== i) })}>✕</Botao>
            </div>
          ))}
          <Botao onClick={() => setP({ ...p, codigos: [...p.codigos, { tipo: 'oem', codigo: '', contato_id: null }] })}>+ Código</Botao>
        </div>
      )}
      {fotoAmpliada !== null && (
        <LightboxFoto
          fotos={listaFotos.map((f) => ({ url: p.id ? f.url : f.previewUrl, nome_arquivo: f.nome_arquivo }))}
          indiceInicial={fotoAmpliada}
          titulo={p.sku ? `${p.sku} — ${p.nome}` : (p.nome || 'Fotos do produto')}
          aoFechar={() => setFotoAmpliada(null)}
        />
      )}
    </Modal>
  )
}
