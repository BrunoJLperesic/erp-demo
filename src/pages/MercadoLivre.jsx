import { useState } from 'react'
import { api } from '../api.js'
import { brl, dataHora, irPara, urlExternaSegura } from '../format.js'
import { Abas, Botao, Cabecalho, Cartao, Entrada, Erro, Etiqueta, EtiquetaStatus, Modal, SeletorItem, Selecao, Tabela, useAcao, useCarregar } from '../ui.jsx'

export default function MercadoLivre() {
  const [aba, setAba] = useState('conexao')
  const status = useCarregar(() => api.get('/marketplace/ml/status'))
  return (
    <>
      <Cabecalho titulo="Mercado Livre" subtitulo="Pedidos pagos entram sozinhos e o estoque dos anúncios vinculados é atualizado a cada ciclo.">
        <Botao variante="primario" onClick={() => irPara('kits')}>Anunciar kit ou pack</Botao>
      </Cabecalho>
      <Abas ativa={aba} onTrocar={setAba} abas={[{ id: 'conexao', rotulo: 'Conexão e sincronização' }, { id: 'anuncios', rotulo: 'Vincular anúncios' },
        { id: 'vinculos', rotulo: 'Anúncios vinculados' }, { id: 'logs', rotulo: 'Logs' }]} />
      {aba === 'conexao' && <Conexao status={status} />}
      {aba === 'anuncios' && <Anuncios />}
      {aba === 'vinculos' && <Vinculos />}
      {aba === 'logs' && <Logs />}
    </>
  )
}

function Conexao({ status }) {
  const [codigo, setCodigo] = useState('')
  const [resultado, setResultado] = useState(null)
  const [executar, ocupado] = useAcao()
  const s = status.dados
  async function conectar() {
    const r = await executar(() => api.get('/marketplace/ml/autorizar'))
    const urlSegura = urlExternaSegura(r?.url)
    if (urlSegura) window.open(urlSegura, '_blank', 'noopener,noreferrer')
  }
  if (status.erro) return <Erro>{status.erro}</Erro>
  if (!s) return null
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Cartao titulo="Conexão">
        {!s.configurado ? (
          <div className="space-y-2 text-sm text-stone-600">
            <p>Falta configurar o aplicativo do Mercado Livre no arquivo <code>.env</code> do servidor:</p>
            <pre className="rounded bg-stone-900 p-3 text-xs text-stone-100">ML_CLIENT_ID=...{'\n'}ML_CLIENT_SECRET=...{'\n'}ML_REDIRECT_URI=https://seu-endereco/api/marketplace/ml/callback</pre>
            <p>Crie o aplicativo em developers.mercadolivre.com.br. O passo a passo está no README.</p>
          </div>
        ) : (
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2">{s.conectado ? <Etiqueta tom="verde">Conectado</Etiqueta> : <Etiqueta tom="amarelo">Não conectado</Etiqueta>}
              {s.conta && <span>conta <b>{s.conta}</b></span>}</div>
            {s.conectado && <p className="text-stone-500">Token renova sozinho (expira {dataHora(s.token_expira_em)}). Última importação: {s.ultima_importacao ? dataHora(s.ultima_importacao) : 'nunca'}.</p>}
            <div className="flex gap-2">
              <Botao variante="primario" onClick={conectar}>{s.conectado ? 'Reconectar' : 'Conectar com o Mercado Livre'}</Botao>
              {s.conectado && <Botao variante="perigo" onClick={async () => (await executar(() => api.post('/marketplace/ml/desconectar'), 'Desconectado')) && status.recarregar()}>Desconectar</Botao>}
            </div>
            <div className="rounded-md bg-stone-50 p-3">
              <p className="mb-2 text-xs text-stone-600">Sem endereço público? Depois de autorizar, copie o valor de <code>code=</code> da barra de endereço e cole aqui:</p>
              <div className="flex gap-2"><Entrada className="flex-1" value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="TG-..." />
                <Botao disabled={!codigo || ocupado} onClick={async () => { if (await executar(() => api.post('/marketplace/ml/codigo', { code: codigo }), 'Mercado Livre conectado')) { setCodigo(''); status.recarregar() } }}>Usar código</Botao></div>
            </div>
          </div>
        )}
      </Cartao>
      <Cartao titulo="Sincronizar agora">
        <p className="mb-3 text-sm text-stone-600">O serviço "worker" já faz isso sozinho a cada 10 minutos. Use os botões para não esperar.</p>
        <div className="flex flex-wrap gap-2">
          <Botao disabled={!s.conectado || ocupado} onClick={async () => setResultado(await executar(() => api.post('/marketplace/sincronizar', { pedidos: true, estoque: false }), 'Pedidos verificados'))}>Importar pedidos</Botao>
          <Botao disabled={!s.conectado || ocupado} onClick={async () => setResultado(await executar(() => api.post('/marketplace/sincronizar', { pedidos: false, estoque: true }), 'Estoque enviado'))}>Enviar estoque alterado</Botao>
          <Botao disabled={!s.conectado || ocupado} onClick={async () => setResultado(await executar(() => api.post('/marketplace/sincronizar', { pedidos: false, estoque: true, forcar_estoque: true }), 'Estoque reenviado'))}>Reenviar todo o estoque</Botao>
        </div>
        {resultado && <pre className="mt-3 overflow-x-auto rounded bg-stone-50 p-3 text-xs">{JSON.stringify(resultado, null, 2)}</pre>}
        <p className="mt-3 text-xs text-stone-500">Com estoque zerado ou negativo, o anúncio recebe a quantidade fixa (padrão 10) por causa do crossdocking.</p>
      </Cartao>
    </div>
  )
}

function Anuncios() {
  const lista = useCarregar(() => api.get('/marketplace/ml/anuncios'))
  const [vincular, setVincular] = useState(null)
  const [mostrar, setMostrar] = useState('pendentes')
  const linhas = (lista.dados || []).filter((a) => mostrar === 'todos' || !a.vinculo_id)
  return (
    <Cartao titulo="Anúncios ativos na sua conta" acoes={<Selecao value={mostrar} onChange={(e) => setMostrar(e.target.value)} opcoes={[{ valor: 'pendentes', rotulo: 'Só os sem vínculo' }, { valor: 'todos', rotulo: 'Todos' }]} />}>
      <Erro>{lista.erro}</Erro>
      <Tabela linhas={lista.dados ? linhas : null} chave="id_anuncio" vazio="Todos os anúncios já estão vinculados."
        colunas={[
          { titulo: 'Anúncio', render: (a) => <><span className="font-mono text-xs">{a.id_anuncio}</span>{a.id_variacao && <span className="text-xs text-stone-500"> var. {a.id_variacao}</span>}</> },
          { titulo: 'Título', campo: 'titulo' }, { titulo: 'Tipo', campo: 'canal' }, { titulo: 'SKU', campo: 'sku' },
          { titulo: 'Preço', campo: 'preco', dinheiro: true, dir: true }, { titulo: 'Estoque ML', campo: 'estoque_ml', dir: true },
          { titulo: '', render: (a) => a.vinculo_id ? <Etiqueta tom="verde">vinculado</Etiqueta>
            : <Botao className="text-xs" variante={a.sugestao ? 'primario' : 'secundario'} onClick={() => setVincular(a)}>{a.sugestao ? `Vincular a ${a.sugestao.nome.slice(0, 18)}…` : 'Vincular'}</Botao> },
        ]} />
      {vincular && <FormVinculo anuncio={vincular} aoFechar={() => setVincular(null)} aoSalvar={() => { setVincular(null); lista.recarregar() }} />}
    </Cartao>
  )
}

function FormVinculo({ anuncio, aoFechar, aoSalvar }) {
  const [item, setItem] = useState(anuncio.sugestao ? { tipo: anuncio.sugestao.kit_id ? 'kit' : 'produto', id: anuncio.sugestao.kit_id || anuncio.sugestao.produto_id, nome: anuncio.sugestao.nome } : null)
  const canais = useCarregar(() => api.get('/canais'))
  const [canal, setCanal] = useState(anuncio.canal_id || '')
  const [executar, ocupado] = useAcao()
  async function salvar() {
    const r = await executar(() => api.post('/marketplace/vinculos', { canal_id: Number(canal), produto_id: item.tipo === 'produto' ? item.id : null, kit_id: item.tipo === 'kit' ? item.id : null,
      id_externo_anuncio: anuncio.id_anuncio, id_variacao_externa: anuncio.id_variacao || '', sku_externo: anuncio.sku, titulo: anuncio.titulo }), 'Anúncio vinculado')
    if (r) aoSalvar()
  }
  return (
    <Modal aberto titulo={`Vincular ${anuncio.id_anuncio}`} aoFechar={aoFechar} largura="max-w-lg"
      rodape={<><Botao onClick={aoFechar}>Cancelar</Botao><Botao variante="primario" disabled={!item || !canal || ocupado} onClick={salvar}>Vincular</Botao></>}>
      <p className="mb-3 text-sm text-stone-600">{anuncio.titulo} · {brl(anuncio.preco)}</p>
      <div className="space-y-3">
        {item ? <div className="flex items-center justify-between rounded-md bg-stone-50 px-3 py-2 text-sm"><span>{item.nome}{item.tipo === 'kit' && <> <Etiqueta tom="azul">kit</Etiqueta></>}</span><Botao variante="fantasma" onClick={() => setItem(null)}>trocar</Botao></div>
          : <SeletorItem aoEscolher={setItem} placeholder="Produto ou kit do ERP…" />}
        <Selecao rotulo="Canal (tipo de anúncio)" value={canal} vazio="Escolha…" onChange={(e) => setCanal(e.target.value)} opcoes={(canais.dados || []).filter((c) => c.tipo_conector === 'mercado_livre').map((c) => ({ valor: c.id, rotulo: c.nome }))} />
      </div>
    </Modal>
  )
}

function Vinculos() {
  const lista = useCarregar(() => api.get('/marketplace/vinculos'))
  const [executar] = useAcao()
  return (
    <Cartao>
      <Erro>{lista.erro}</Erro>
      <Tabela linhas={lista.dados} vazio="Nenhum anúncio vinculado ainda."
        colunas={[
          { titulo: 'Anúncio', render: (v) => {
            const link = urlExternaSegura(v.permalink)
            return <><span className="font-mono text-xs">{v.id_externo_anuncio}</span>{v.id_variacao_externa && <span className="text-xs text-stone-500"> var. {v.id_variacao_externa}</span>}{link && <> <a href={link} target="_blank" rel="noopener noreferrer" className="text-xs text-marca-700 underline">Abrir no ML ↗</a></>}</>
          } },
          { titulo: 'Item do ERP', render: (v) => <><span className="font-mono text-xs text-stone-500">{v.item_sku}</span> {v.item_nome}{v.kit_id && <> <Etiqueta tom={v.item_tipo_kit === 'pack' ? 'amarelo' : 'azul'}>{v.item_tipo_kit === 'pack' ? 'pack' : 'kit'}</Etiqueta></>}</> },
          { titulo: 'Último envio', render: (v) => (v.ultimo_estoque_enviado ?? '—'), dir: true },
          { titulo: 'Em', render: (v) => dataHora(v.ultima_sincronizacao) },
          { titulo: '', render: (v) => <>{v.precisa_sincronizar && <Etiqueta tom="amarelo">aguardando envio</Etiqueta>}{!v.sincronizar_estoque && <Etiqueta>sem sincronizar</Etiqueta>}</> },
          { titulo: '', render: (v) => <Botao variante="fantasma" className="text-xs" onClick={async () => { if (window.confirm('Remover vínculo?') && await executar(() => api.del(`/marketplace/vinculos/${v.id}`), 'Vínculo removido')) lista.recarregar() }}>Remover</Botao> },
        ]} />
    </Cartao>
  )
}

function Logs() {
  const [status, setStatus] = useState('erro')
  const lista = useCarregar(() => api.get('/marketplace/logs', { status }), [status])
  const [executar] = useAcao()
  return (
    <Cartao titulo="Registro de sincronização" acoes={<Selecao value={status} vazio="Todos" onChange={(e) => setStatus(e.target.value)} opcoes={[{ valor: 'erro', rotulo: 'Com erro' }, { valor: 'ok', rotulo: 'OK' }, { valor: 'resolvido', rotulo: 'Resolvidos' }]} />}>
      <Erro>{lista.erro}</Erro>
      <Tabela linhas={lista.dados} vazio="Nenhum registro."
        colunas={[
          { titulo: 'Quando', render: (l) => dataHora(l.atualizado_em) }, { titulo: 'Tipo', campo: 'tipo' }, { titulo: 'Referência', render: (l) => <span className="font-mono text-xs">{l.referencia}</span> },
          { titulo: 'Status', render: (l) => <EtiquetaStatus status={l.status} /> }, { titulo: 'Mensagem', render: (l) => <span className="text-xs">{l.mensagem}</span> },
          { titulo: 'Tent.', campo: 'tentativas', dir: true },
          { titulo: '', render: (l) => l.pode_retentar && <Botao className="text-xs" onClick={async () => { const r = await executar(() => api.post(`/marketplace/logs/${l.id}/retentar`)); if (r) lista.recarregar() }}>Reprocessar</Botao> },
        ]} />
    </Cartao>
  )
}
