import { useState } from 'react'
import { api } from '../api.js'
import { linkWhatsapp } from '../format.js'
import { AreaTexto, Botao, Cabecalho, Cartao, Entrada, Erro, Etiqueta, Modal, Selecao, Tabela, useAcao, useAviso, useCarregar } from '../ui.jsx'

const VAZIO = { categoria: 'fornecedor', nome_fantasia: '', cnpj_cpf: '', telefone_whatsapp: '', email: '', prazo_entrega_dias: '',
  condicao_pagamento: '', observacoes: '', ativo: true }

export default function Contatos() {
  const [categoria, setCategoria] = useState('')
  const [busca, setBusca] = useState('')
  const [editando, setEditando] = useState(null)
  const avisar = useAviso()
  const lista = useCarregar(() => api.get('/contatos', { categoria, q: busca }), [categoria, busca])
  const copiar = (texto) => { navigator.clipboard?.writeText(texto); avisar('Copiado') }

  return (
    <>
      <Cabecalho titulo="Fornecedores e logística" subtitulo="Contatos comerciais e de frete em um só lugar.">
        <Botao variante="primario" onClick={() => setEditando({ ...VAZIO })}>Novo contato</Botao>
      </Cabecalho>
      <Cartao>
        <div className="mb-3 flex gap-3">
          <Selecao className="w-48" value={categoria} onChange={(e) => setCategoria(e.target.value)} vazio="Todos"
            opcoes={[{ valor: 'fornecedor', rotulo: 'Fornecedores' }, { valor: 'logistica', rotulo: 'Logística / transportadoras' }]} />
          <Entrada className="flex-1" placeholder="Buscar por nome, CNPJ ou observações (regiões, tabela de frete…)" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <Erro>{lista.erro}</Erro>
        <Tabela linhas={lista.dados} aoClicar={setEditando} vazio="Nenhum contato."
          colunas={[
            { titulo: 'Nome', campo: 'nome_fantasia' },
            { titulo: 'Categoria', render: (c) => <Etiqueta tom={c.categoria === 'fornecedor' ? 'azul' : 'amarelo'}>{c.categoria === 'fornecedor' ? 'Fornecedor' : 'Logística'}</Etiqueta> },
            { titulo: 'Prazo', render: (c) => (c.prazo_entrega_dias != null ? `${c.prazo_entrega_dias} dias` : '—') },
            { titulo: 'Pagamento', campo: 'condicao_pagamento' },
            { titulo: '', render: (c) => (
              <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                {c.telefone_whatsapp && <a className="rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700" href={linkWhatsapp(c.telefone_whatsapp)} target="_blank" rel="noreferrer">WhatsApp</a>}
                {c.cnpj_cpf && <Botao variante="fantasma" className="text-xs" onClick={() => copiar(c.cnpj_cpf)}>CNPJ</Botao>}
                {c.email && <Botao variante="fantasma" className="text-xs" onClick={() => copiar(c.email)}>E-mail</Botao>}
              </div>) },
          ]} />
      </Cartao>
      {editando && <FormContato inicial={editando} aoFechar={() => setEditando(null)} aoSalvar={() => { setEditando(null); lista.recarregar() }} />}
    </>
  )
}

function FormContato({ inicial, aoFechar, aoSalvar }) {
  const [c, setC] = useState({ ...VAZIO, ...inicial })
  const [executar, ocupado] = useAcao()
  const campo = (n) => ({ value: c[n] ?? '', onChange: (e) => setC({ ...c, [n]: e.target.value }) })
  async function salvar() {
    const corpo = { ...c, prazo_entrega_dias: c.prazo_entrega_dias === '' ? null : Number(c.prazo_entrega_dias) }
    const r = await executar(() => (c.id ? api.put(`/contatos/${c.id}`, corpo) : api.post('/contatos', corpo)), 'Contato salvo')
    if (r) aoSalvar()
  }
  return (
    <Modal aberto titulo={c.id ? c.nome_fantasia : 'Novo contato'} aoFechar={aoFechar}
      rodape={<><Botao onClick={aoFechar}>Cancelar</Botao><Botao variante="primario" disabled={ocupado} onClick={salvar}>Salvar</Botao></>}>
      <div className="grid grid-cols-2 gap-3">
        <Selecao rotulo="Categoria" {...campo('categoria')} opcoes={[{ valor: 'fornecedor', rotulo: 'Fornecedor' }, { valor: 'logistica', rotulo: 'Logística / transportadora' }]} />
        <Entrada rotulo="Nome fantasia" {...campo('nome_fantasia')} />
        <Entrada rotulo="CNPJ / CPF" {...campo('cnpj_cpf')} />
        <Entrada rotulo="WhatsApp" {...campo('telefone_whatsapp')} dica="Com DDD. Ex.: (11) 98765-4321" />
        <Entrada rotulo="E-mail" type="email" {...campo('email')} />
        <Entrada rotulo="Prazo de entrega (dias)" type="number" {...campo('prazo_entrega_dias')} />
        <Entrada rotulo="Condição de pagamento" className="col-span-2" {...campo('condicao_pagamento')} />
        <AreaTexto rotulo="Observações (regiões atendidas, tabela de frete…)" className="col-span-2" {...campo('observacoes')} />
      </div>
    </Modal>
  )
}
