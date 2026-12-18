import { useState } from 'react'
import { api } from '../api.js'
import { brl, data, FAIXA_CLIENTE, linkWhatsapp } from '../format.js'
import { AreaTexto, Botao, Cabecalho, Cartao, Entrada, Erro, Etiqueta, EtiquetaStatus, Marcador, Modal, Selecao, Tabela, useAcao, useCarregar } from '../ui.jsx'

const VAZIO = { nome: '', telefone_whatsapp: '', email: '', cpf_cnpj: '', cep: '', logradouro: '', numero: '', complemento: '', bairro: '',
  cidade: '', uf: '', origem: 'manual', aceite_comunicacao: false, observacoes: '', ativo: true }

export function EtiquetaFaixa({ faixa }) {
  const f = FAIXA_CLIENTE[faixa]
  return f ? <Etiqueta tom={f.tom}>{f.rotulo}</Etiqueta> : <span className="text-xs text-stone-400">—</span>
}

export default function Clientes() {
  const [busca, setBusca] = useState('')
  const [faixa, setFaixa] = useState('')
  const [editando, setEditando] = useState(null)
  const lista = useCarregar(() => api.get('/clientes', { q: busca, faixa }), [busca, faixa])
  return (
    <>
      <Cabecalho titulo="Clientes" subtitulo="Ranking pelo total gasto desde sempre: Bronze a partir de R$ 100, Prata de R$ 500, Ouro de R$ 1.000.">
        <Botao variante="primario" onClick={() => setEditando({ ...VAZIO })}>Novo cliente</Botao>
      </Cabecalho>
      <Cartao>
        <div className="mb-3 flex gap-3">
          <Entrada className="flex-1" placeholder="Buscar por nome, telefone, e-mail ou cidade…" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <Selecao className="w-44" value={faixa} onChange={(e) => setFaixa(e.target.value)} vazio="Todas as faixas"
            opcoes={[...Object.entries(FAIXA_CLIENTE).map(([valor, f]) => ({ valor, rotulo: f.rotulo })), { valor: 'sem', rotulo: 'Sem faixa' }]} />
        </div>
        <Erro>{lista.erro}</Erro>
        <Tabela linhas={lista.dados} aoClicar={setEditando} vazio="Nenhum cliente."
          colunas={[
            { titulo: '#', render: (_, i) => <span className="text-stone-400">{i + 1}º</span> },
            { titulo: 'Nome', campo: 'nome' },
            { titulo: 'Faixa', render: (c) => <EtiquetaFaixa faixa={c.faixa} /> },
            { titulo: 'Total gasto', campo: 'total_gasto', dinheiro: true, dir: true },
            { titulo: 'Compras', campo: 'compras', dir: true },
            { titulo: 'Última compra', render: (c) => data(c.ultima_compra) },
            { titulo: 'Cidade', render: (c) => (c.cidade ? `${c.cidade}${c.uf ? `/${c.uf}` : ''}` : '—') },
            { titulo: '', render: (c) => c.telefone_whatsapp && <a onClick={(e) => e.stopPropagation()} className="rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white" href={linkWhatsapp(c.telefone_whatsapp)} target="_blank" rel="noreferrer">WhatsApp</a> },
          ]} />
      </Cartao>
      {editando && <FormCliente inicial={editando} aoFechar={() => setEditando(null)} aoSalvar={() => { setEditando(null); lista.recarregar() }} />}
    </>
  )
}

function FormCliente({ inicial, aoFechar, aoSalvar }) {
  const [c, setC] = useState({ ...VAZIO, ...inicial })
  const [executar, ocupado] = useAcao()
  const compras = useCarregar(() => (inicial.id ? api.get(`/clientes/${inicial.id}`) : Promise.resolve(null)))
  const campo = (n) => ({ value: c[n] ?? '', onChange: (e) => setC({ ...c, [n]: e.target.value }) })
  async function buscarCep() {
    const cep = (c.cep || '').replace(/\D/g, '')
    if (cep.length !== 8) return
    try {
      const r = await (await fetch(`https://viacep.com.br/ws/${cep}/json/`)).json()
      if (!r.erro) setC((x) => ({ ...x, logradouro: r.logradouro, bairro: r.bairro, cidade: r.localidade, uf: r.uf }))
    } catch { /* sem internet: preenche à mão */ }
  }
  async function salvar() {
    const r = await executar(() => (c.id ? api.put(`/clientes/${c.id}`, c) : api.post('/clientes', c)), 'Cliente salvo')
    if (r) aoSalvar()
  }
  return (
    <Modal aberto titulo={c.id ? c.nome : 'Novo cliente'} aoFechar={aoFechar} largura="max-w-3xl"
      rodape={<><Botao onClick={aoFechar}>Cancelar</Botao><Botao variante="primario" disabled={ocupado} onClick={salvar}>Salvar</Botao></>}>
      {c.id && <div className="mb-4 flex items-center gap-3 rounded-md bg-stone-50 px-3 py-2 text-sm">
        <EtiquetaFaixa faixa={c.faixa} /> <span>Total gasto <b className="num">{brl(c.total_gasto)}</b> em {c.compras} compra(s)</span>
        <span className="text-stone-500">· primeira {data(c.primeira_compra)} · última {data(c.ultima_compra)}</span>
      </div>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        <Entrada rotulo="Nome" className="col-span-2 md:col-span-4" {...campo('nome')} />
        <Entrada rotulo="WhatsApp" className="col-span-2" {...campo('telefone_whatsapp')} />
        <Entrada rotulo="E-mail" className="col-span-2 md:col-span-3" {...campo('email')} />
        <Entrada rotulo="CPF / CNPJ" className="col-span-2 md:col-span-3" {...campo('cpf_cnpj')} />
        <Entrada rotulo="CEP" className="col-span-1" {...campo('cep')} onBlur={buscarCep} />
        <Entrada rotulo="Rua" className="col-span-2 md:col-span-4" {...campo('logradouro')} />
        <Entrada rotulo="Número" className="col-span-1" {...campo('numero')} />
        <Entrada rotulo="Complemento" className="col-span-2" {...campo('complemento')} />
        <Entrada rotulo="Bairro" className="col-span-2" {...campo('bairro')} />
        <Entrada rotulo="Cidade" className="col-span-1" {...campo('cidade')} />
        <Entrada rotulo="UF" className="col-span-1" maxLength={2} {...campo('uf')} />
        <AreaTexto rotulo="Observações" className="col-span-2 md:col-span-6" {...campo('observacoes')} />
        <div className="col-span-2 md:col-span-6"><Marcador rotulo="Aceita receber cupons e novidades (LGPD)" checked={c.aceite_comunicacao} onChange={(e) => setC({ ...c, aceite_comunicacao: e.target.checked })} /></div>
      </div>
      {compras.dados?.compras?.length > 0 && <>
        <h3 className="mb-2 mt-5 text-sm font-semibold">Compras</h3>
        <Tabela linhas={compras.dados.compras} colunas={[
          { titulo: 'Venda', render: (v) => <a className="text-marca-700 underline" href={`#/vendas?id=${v.id}`}>#{v.id}</a> },
          { titulo: 'Data', render: (v) => data(v.data_venda) }, { titulo: 'Canal', campo: 'canal' },
          { titulo: 'Valor', campo: 'valor_bruto', dinheiro: true, dir: true }, { titulo: '', render: (v) => <EtiquetaStatus status={v.status} /> },
        ]} />
      </>}
    </Modal>
  )
}
