import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { Botao, Cabecalho, Cartao, Entrada, Erro, Etiqueta, Marcador, Modal, Selecao, Tabela, useAcao, useCarregar } from '../ui.jsx'

const PARAMETROS = [
  ['taxa_nota_fiscal_pct', 'Taxa de nota fiscal (%)', 'Entra no custo de toda venda, em todos os canais'],
  ['qtd_publicada_sem_estoque', 'Quantidade publicada no ML sem estoque', 'Crossdocking: usada quando o disponível é 0 ou negativo'],
  ['faixa_bronze', 'Cliente Bronze a partir de (R$)', null], ['faixa_prata', 'Cliente Prata a partir de (R$)', null], ['faixa_ouro', 'Cliente Ouro a partir de (R$)', null],
  ['saldo_inicial_caixa', 'Saldo inicial da conta Mercado Pago (R$)', 'Ponto de partida do fluxo de caixa'],
  ['ml_dias_repasse', 'Dias até o ML liberar o dinheiro', 'Usado para prever o vencimento das contas a receber do ML'],
]

export default function Configuracoes({ usuario }) {
  const cfg = useCarregar(() => api.get('/configuracoes'))
  const [valores, setValores] = useState({})
  const [executar, ocupado] = useAcao()
  useEffect(() => { if (cfg.dados) setValores(cfg.dados) }, [cfg.dados])
  return (
    <>
      <Cabecalho titulo="Configurações" subtitulo="Parâmetros do negócio e usuários do sistema." />
      <Erro>{cfg.erro}</Erro>
      <Cartao titulo="Parâmetros" acoes={<Botao variante="primario" disabled={ocupado} onClick={async () => { const r = await executar(() => api.put('/configuracoes', valores), 'Configurações salvas'); if (r) setValores(r) }}>Salvar</Botao>}>
        <div className="grid gap-4 md:grid-cols-2">
          {PARAMETROS.map(([chave, rotulo, dica]) => (
            <Entrada key={chave} rotulo={rotulo} dica={dica} type="number" step="0.01" value={valores[chave] ?? ''} onChange={(e) => setValores({ ...valores, [chave]: e.target.value })} />
          ))}
        </div>
      </Cartao>
      <Usuarios atual={usuario} />
    </>
  )
}

function Usuarios({ atual }) {
  const lista = useCarregar(() => api.get('/usuarios'))
  const [editando, setEditando] = useState(null)
  const [executar, ocupado] = useAcao()
  async function salvar() {
    const corpo = { ...editando, senha: editando.senha || null }
    const r = await executar(() => (editando.id ? api.put(`/usuarios/${editando.id}`, corpo) : api.post('/usuarios', corpo)), 'Usuário salvo')
    if (r) { setEditando(null); lista.recarregar() }
  }
  return (
    <Cartao titulo="Usuários" className="mt-4" acoes={<Botao onClick={() => setEditando({ nome: '', email: '', perfil: 'operador', ativo: true, senha: '' })}>Novo usuário</Botao>}>
      <p className="mb-3 text-sm text-stone-500">Perfis existem, mas sem travas por enquanto: todos podem tudo. Cada movimentação registra quem fez.</p>
      <Tabela linhas={lista.dados} aoClicar={(u) => setEditando({ ...u, senha: '' })} colunas={[
        { titulo: 'Nome', render: (u) => <>{u.nome}{u.id === atual?.id && <> <Etiqueta tom="azul">você</Etiqueta></>}</> }, { titulo: 'E-mail', campo: 'email' },
        { titulo: 'Perfil', campo: 'perfil' }, { titulo: '', render: (u) => !u.ativo && <Etiqueta>inativo</Etiqueta> }]} />
      {editando && <Modal aberto titulo={editando.id ? editando.nome : 'Novo usuário'} aoFechar={() => setEditando(null)} largura="max-w-md"
        rodape={<><Botao onClick={() => setEditando(null)}>Cancelar</Botao><Botao variante="primario" disabled={ocupado} onClick={salvar}>Salvar</Botao></>}>
        <div className="space-y-3">
          <Entrada rotulo="Nome" value={editando.nome} onChange={(e) => setEditando({ ...editando, nome: e.target.value })} />
          <Entrada rotulo="E-mail" type="email" value={editando.email} onChange={(e) => setEditando({ ...editando, email: e.target.value })} />
          <Selecao rotulo="Perfil" value={editando.perfil} onChange={(e) => setEditando({ ...editando, perfil: e.target.value })} opcoes={[{ valor: 'admin', rotulo: 'Administrador' }, { valor: 'operador', rotulo: 'Operador' }]} />
          <Entrada rotulo={editando.id ? 'Nova senha (deixe vazio para manter)' : 'Senha (mín. 8 caracteres)'} type="password" value={editando.senha} onChange={(e) => setEditando({ ...editando, senha: e.target.value })} />
          <Marcador rotulo="Ativo" checked={editando.ativo} onChange={(e) => setEditando({ ...editando, ativo: e.target.checked })} />
        </div>
      </Modal>}
    </Cartao>
  )
}
