import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { brl, hojeISO, num } from '../format.js'
import { AreaTexto, Botao, Entrada, Marcador, Modal, SeletorItem, Selecao, useAcao, useAviso, useCarregar } from '../ui.jsx'

export default function ModalVendaManual({ aberto, aoFechar, aoSalvar }) {
  const canais = useCarregar(() => api.get('/canais'))
  const clientes = useCarregar(() => api.get('/clientes'))
  const configs = useCarregar(() => api.get('/configuracoes'))
  const [executar, ocupado] = useAcao()
  const avisar = useAviso()

  const [form, setForm] = useState({
    canal_id: '',
    cliente_id: '',
    pedido_externo_id: '',
    data_venda: hojeISO(),
    data_recebimento: hojeISO(),
    data_receb_editada: false,
    desconto: '0',
    frete: '0',
    taxas: '',
    ja_recebido: true,
    baixar_estoque: true,
    observacao: '',
    itens: [],
  })

  useEffect(() => {
    if (!form.canal_id && canais.dados?.length) {
      const padrao = canais.dados.find((c) => c.codigo === 'whatsapp') || canais.dados[0]
      if (padrao) setForm((f) => ({ ...f, canal_id: String(padrao.id) }))
    }
  }, [canais.dados, form.canal_id])

  if (!aberto) return null

  const canalAtual = (canais.dados || []).find((c) => String(c.id) === String(form.canal_id))
  const ehMercadoLivre = canalAtual?.tipo_conector === 'mercado_livre'
  const comissaoPadraoCanal = num(canalAtual?.comissao_pct)
  const taxaNfPct = num(configs.dados?.taxa_nota_fiscal_pct ?? 16)

  async function adicionarItem(item) {
    let preco = item.custo
    let comissaoItem = null
    let freteSugerido = 0
    if (form.canal_id) {
      try {
        const sug = await api.get('/orcamentos/sugerir-preco', {
          canal_id: form.canal_id,
          [item.tipo === 'kit' ? 'kit_id' : 'produto_id']: item.id,
        })
        if (sug?.preco_unitario != null) preco = sug.preco_unitario
        if (sug?.comissao_pct != null) comissaoItem = sug.comissao_pct
        if (sug?.frete_venda != null) freteSugerido = num(sug.frete_venda)
      } catch {
        /* mantém custo como base */
      }
    }
    setForm((f) => ({
      ...f,
      frete: num(f.frete) === 0 && freteSugerido > 0 ? String(freteSugerido) : f.frete,
      itens: [
        ...f.itens,
        {
          produto_id: item.tipo === 'produto' ? item.id : null,
          kit_id: item.tipo === 'kit' ? item.id : null,
          sku: item.sku,
          nome: item.nome,
          tipo: item.tipo,
          disponivel: item.disponivel,
          custo: num(item.custo),
          embalagem: num(item.embalagem),
          custo_operacional: num(item.custo_operacional),
          comissao_pct: comissaoItem,
          quantidade: 1,
          preco_unitario: String(preco),
        },
      ],
    }))
  }

  // Cálculo ao vivo (espelhando services/vendas.py)
  const subtotal = form.itens.reduce((s, i) => s + num(i.quantidade) * num(i.preco_unitario), 0)
  const desconto = num(form.desconto)
  const frete = num(form.frete)
  const valorBruto = Math.max(0, subtotal - desconto)
  const fatorDesconto = subtotal > 0 ? valorBruto / subtotal : 0
  const comissaoAuto = form.itens.reduce((s, i) => {
    const pctItem = i.comissao_pct != null ? num(i.comissao_pct) : comissaoPadraoCanal
    return s + num(i.quantidade) * num(i.preco_unitario) * (pctItem / 100)
  }, 0) * fatorDesconto
  const taxasEfetivas = form.taxas !== '' ? num(form.taxas) : comissaoAuto
  const taxaNfRs = valorBruto * (taxaNfPct / 100)
  const custoPecas = form.itens.reduce((s, i) => s + num(i.quantidade) * num(i.custo), 0)
  const custosExtras = form.itens.reduce((s, i) => s + num(i.quantidade) * (num(i.embalagem) + num(i.custo_operacional)), 0)
  const valorLiquido = valorBruto - taxasEfetivas - frete
  const margemEstimada = valorBruto - custoPecas - custosExtras - taxasEfetivas - taxaNfRs - frete

  async function salvar() {
    if (!form.itens.length) {
      avisar('Adicione pelo menos uma peça ou kit vendido', 'erro')
      return
    }
    const payload = {
      canal_id: Number(form.canal_id),
      cliente_id: form.cliente_id ? Number(form.cliente_id) : null,
      pedido_externo_id: form.pedido_externo_id.trim() || null,
      data_venda: form.data_venda || null,
      desconto: form.desconto || '0',
      frete: form.frete || '0',
      taxas: form.taxas !== '' ? form.taxas : null,
      ja_recebido: form.ja_recebido,
      data_recebimento: form.data_recebimento || form.data_venda || null,
      baixar_estoque: form.baixar_estoque,
      observacao: form.observacao.trim() || null,
      itens: form.itens.map((i) => ({
        produto_id: i.produto_id,
        kit_id: i.kit_id,
        quantidade: Number(i.quantidade),
        preco_unitario: String(i.preco_unitario),
      })),
    }
    const r = await executar(() => api.post('/vendas', payload), 'Venda manual registrada e lançada no caixa')
    if (r) aoSalvar(r)
  }

  return (
    <Modal
      aberto={aberto}
      titulo="Lançar venda manual (Mercado Livre pré-API ou WhatsApp)"
      aoFechar={aoFechar}
      largura="max-w-5xl"
      rodape={
        <>
          <Botao onClick={aoFechar}>Cancelar</Botao>
          <Botao variante="primario" disabled={ocupado || !form.itens.length} onClick={salvar}>
            {ocupado ? 'Registrando…' : 'Confirmar venda e lançar no caixa'}
          </Botao>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Selecao
          rotulo="Canal da venda"
          value={form.canal_id}
          onChange={(e) => setForm({ ...form, canal_id: e.target.value })}
          opcoes={(canais.dados || []).map((c) => ({ valor: c.id, rotulo: c.nome }))}
        />
        <Entrada
          rotulo="Data da venda"
          type="date"
          value={form.data_venda}
          onChange={(e) =>
            setForm((f) => ({
              ...f,
              data_venda: e.target.value,
              data_recebimento: f.data_receb_editada ? f.data_recebimento : e.target.value,
            }))
          }
        />
        <Selecao
          rotulo="Cliente (opcional)"
          value={form.cliente_id}
          vazio="Sem cliente vinculado"
          onChange={(e) => setForm({ ...form, cliente_id: e.target.value })}
          opcoes={(clientes.dados || []).map((c) => ({ valor: c.id, rotulo: c.nome }))}
        />
        <Entrada
          rotulo={ehMercadoLivre ? 'Nº pedido ML (opcional)' : 'Código externo (opcional)'}
          placeholder={ehMercadoLivre ? 'Ex.: 2000009876543210' : 'Opcional'}
          dica={ehMercadoLivre ? 'Evita duplicar quando ligar a API' : null}
          value={form.pedido_externo_id}
          onChange={(e) => setForm({ ...form, pedido_externo_id: e.target.value })}
        />
      </div>

      <div className="mt-4">
        <SeletorItem aoEscolher={adicionarItem} placeholder="Buscar peça ou kit vendido por SKU, nome, marca ou código…" />
      </div>

      {form.itens.length > 0 && (
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs uppercase text-stone-500">
              <th className="py-1">Item</th>
              <th className="text-right">Disp.</th>
              <th className="w-20 text-right">Qtd</th>
              <th className="w-28 text-right">Preço un. (R$)</th>
              <th className="w-28 text-right">Subtotal</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {form.itens.map((i, idx) => (
              <tr key={idx} className="border-b border-stone-100">
                <td className="py-1.5">
                  <span className="font-mono text-xs text-stone-500">{i.sku}</span> {i.nome}
                </td>
                <td className="num text-right text-xs text-stone-500">{i.disponivel ?? ''}</td>
                <td className="text-right">
                  <input
                    type="number"
                    min="1"
                    className="w-16 rounded border border-stone-300 px-2 py-1 text-right"
                    value={i.quantidade}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        itens: form.itens.map((x, j) => (j === idx ? { ...x, quantidade: e.target.value } : x)),
                      })
                    }
                  />
                </td>
                <td className="text-right">
                  <input
                    type="number"
                    step="0.01"
                    className="w-24 rounded border border-stone-300 px-2 py-1 text-right"
                    value={i.preco_unitario}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        itens: form.itens.map((x, j) => (j === idx ? { ...x, preco_unitario: e.target.value } : x)),
                      })
                    }
                  />
                </td>
                <td className="num text-right">{brl(num(i.quantidade) * num(i.preco_unitario))}</td>
                <td className="text-right">
                  <button
                    type="button"
                    className="text-stone-400 hover:text-red-600"
                    onClick={() => setForm({ ...form, itens: form.itens.filter((_, j) => j !== idx) })}
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="mt-4 grid gap-3 md:grid-cols-12">
        <div className="space-y-3 md:col-span-5">
          <div className="grid grid-cols-3 gap-2">
            <Entrada
              rotulo="Desconto (R$)"
              type="number"
              step="0.01"
              value={form.desconto}
              onChange={(e) => setForm({ ...form, desconto: e.target.value })}
            />
            <Entrada
              rotulo="Comissão canal (R$)"
              type="number"
              step="0.01"
              placeholder={comissaoAuto.toFixed(2)}
              dica="Vazio = calcula %"
              value={form.taxas}
              onChange={(e) => setForm({ ...form, taxas: e.target.value })}
            />
            <Entrada
              rotulo="Frete loja (R$)"
              type="number"
              step="0.01"
              value={form.frete}
              onChange={(e) => setForm({ ...form, frete: e.target.value })}
            />
          </div>
          <AreaTexto
            rotulo="Observação (opcional)"
            placeholder="Ex.: Venda ML antes da API / Venda rápida WhatsApp…"
            value={form.observacao}
            onChange={(e) => setForm({ ...form, observacao: e.target.value })}
          />
        </div>

        <div className="space-y-2.5 rounded-lg border border-stone-200 bg-stone-50 p-3 md:col-span-4">
          <Marcador
            rotulo="Valor já entrou na conta (Mercado Pago)"
            checked={form.ja_recebido}
            onChange={(e) => setForm({ ...form, ja_recebido: e.target.checked })}
          />
          <Entrada
            rotulo={form.ja_recebido ? 'Data do recebimento no caixa' : 'Previsão de recebimento'}
            type="date"
            value={form.data_recebimento}
            onChange={(e) => setForm({ ...form, data_recebimento: e.target.value, data_receb_editada: true })}
          />
          <div className="pt-1">
            <Marcador
              rotulo="Baixar peças do estoque"
              checked={form.baixar_estoque}
              onChange={(e) => setForm({ ...form, baixar_estoque: e.target.checked })}
            />
            <p className="mt-0.5 text-[11px] text-stone-500">
              Desmarque apenas se esta venda for antiga e o saldo atual do estoque já tiver sido contado depois dela.
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-stone-200 bg-white p-3 text-right text-sm md:col-span-3">
          <div className="space-y-1">
            <div className="flex justify-between text-xs text-stone-500">
              <span>Valor bruto</span>
              <span className="num">{brl(valorBruto)}</span>
            </div>
            <div className="flex justify-between text-xs text-stone-500">
              <span>Comissão + Frete</span>
              <span className="num">-{brl(taxasEfetivas + frete)}</span>
            </div>
          </div>
          <div className="my-2 border-t border-stone-200 pt-2">
            <div className="text-[11px] uppercase tracking-wider text-stone-500">Repasse ao caixa</div>
            <div className="num text-xl font-semibold text-emerald-700">{brl(valorLiquido)}</div>
          </div>
          <div className={`text-xs ${margemEstimada <= 0 ? 'font-semibold text-red-700' : 'text-stone-600'}`}>
            Margem líquida: <span className="num">{brl(margemEstimada)}</span>
          </div>
        </div>
      </div>
    </Modal>
  )
}
