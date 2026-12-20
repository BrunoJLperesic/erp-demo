// Backend simulado para a demonstração: tudo roda no navegador, sem servidor.
// Os dados ficam no localStorage; "Resetar dados" volta ao estado inicial.
const CHAVE = 'erp_demo_db_v2'

const r2 = (x) => Math.round((Number(x) || 0) * 100) / 100
const n = (x) => Number(x) || 0
function dia(offset = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return d.toISOString().slice(0, 10)
}
const agoraISO = () => new Date().toISOString()

// ---------------------------------------------------------------- dados iniciais
function semente() {
  const p = (id, sku, nome, marca, tipo, custo, estoque, minimo, fornecedor_id, emb = 2.5) => ({
    id, sku, nome, marca, tipo, subtipo_ou_especificacao: '', unidade: 'UN', custo_atual: custo,
    custo_embalagem: emb, custo_operacional: 1.5, estoque_atual: estoque, estoque_reservado: 0,
    estoque_minimo: minimo, qtd_publicada_sem_estoque: null, imagem_url: null, ativo: true,
    fornecedor_id, aplicacoes: [], codigos: [], fotos: [], videos: [], descricao: '',
  })
  const produtos = [
    p(1, 'MOU-LOG-M170', 'Mouse sem fio Logitech M170', 'Logitech', 'Periféricos', 42.9, 52, 10, 1),
    p(2, 'TEC-MUL-TC213', 'Teclado USB ABNT2 Multilaser', 'Multilaser', 'Periféricos', 38.5, 36, 8, 2),
    p(3, 'HEA-JBL-T500', 'Headset JBL Tune 500 P2', 'JBL', 'Áudio', 119.0, 10, 5, 1),
    p(4, 'WEB-LOG-C270', 'Webcam Logitech C270 HD 720p', 'Logitech', 'Periféricos', 139.9, 4, 5, 1),
    p(5, 'CAB-HDMI-2M', 'Cabo HDMI 2.0 4K 2 metros', 'Vinik', 'Cabos', 12.4, 110, 20, 2, 1.2),
    p(6, 'CAB-USBC-1M', 'Cabo USB-C para USB-C 60W 1 metro', 'Baseus', 'Cabos', 14.9, 3, 15, 2, 1.2),
    p(7, 'HUB-USBC-7EM1', 'Hub USB-C 7 em 1 HDMI/USB 3.0/SD', 'Ugreen', 'Adaptadores', 98.0, 20, 4, 1),
    p(8, 'SSD-KIN-480', 'SSD Kingston A400 480GB SATA', 'Kingston', 'Armazenamento', 189.0, 16, 4, 1),
    p(9, 'PEN-SAN-64', 'Pendrive SanDisk Ultra 64GB USB 3.0', 'SanDisk', 'Armazenamento', 29.9, 56, 10, 2, 1.2),
    p(10, 'CAR-BAS-20W', 'Carregador USB-C 20W PD', 'Baseus', 'Energia', 45.0, 0, 6, 2),
    p(11, 'SUP-NOT-ALU', 'Suporte para notebook em alumínio', 'Octoo', 'Acessórios', 55.0, 24, 5, 2, 4),
    p(12, 'PAD-GAM-XL', 'Mousepad gamer XL 90x40cm', 'Redragon', 'Acessórios', 32.0, 28, 6, 2, 3),
  ]
  produtos[0].codigos = [{ tipo: 'oem', codigo: '7891234560017' }]
  produtos[7].codigos = [{ tipo: 'fabricante', codigo: 'SA400S37/480G' }]

  const canais = [
    { id: 1, codigo: 'ml_classico', nome: 'Mercado Livre Clássico', tipo_conector: 'mercado_livre', tipo_anuncio_externo: 'gold_special', ativo: true, comissao_pct: 12, margem_alvo_pct: 20, margem_minima_pct: 8, margem_atencao_pct: 12 },
    { id: 2, codigo: 'ml_premium', nome: 'Mercado Livre Premium', tipo_conector: 'mercado_livre', tipo_anuncio_externo: 'gold_pro', ativo: true, comissao_pct: 17, margem_alvo_pct: 20, margem_minima_pct: 8, margem_atencao_pct: 12 },
    { id: 3, codigo: 'whatsapp', nome: 'WhatsApp / Balcão', tipo_conector: 'manual', tipo_anuncio_externo: null, ativo: true, comissao_pct: 0, margem_alvo_pct: 25, margem_minima_pct: 10, margem_atencao_pct: 15 },
  ]

  const kits = [
    { id: 1, tipo: 'kit', sku_kit: 'KIT-HOME-OFFICE', nome_kit: 'Kit Home Office (mouse + teclado + mousepad + suporte)', custo_embalagem: 6, custo_operacional: 2, ativo: true, condicao: 'new', itens: [{ produto_id: 1, quantidade: 1 }, { produto_id: 2, quantidade: 1 }, { produto_id: 12, quantidade: 1 }, { produto_id: 11, quantidade: 1 }] },
    { id: 2, tipo: 'kit', sku_kit: 'KIT-VIDEOCHAMADA', nome_kit: 'Kit Videochamada (webcam + headset)', custo_embalagem: 5, custo_operacional: 2, ativo: true, condicao: 'new', itens: [{ produto_id: 4, quantidade: 1 }, { produto_id: 3, quantidade: 1 }] },
    { id: 3, tipo: 'pack', sku_kit: 'PACK-3X-HDMI', nome_kit: 'Pack 3x Cabo HDMI 2.0 2m', custo_embalagem: 2, custo_operacional: 1.5, ativo: true, condicao: 'new', itens: [{ produto_id: 5, quantidade: 3 }] },
    { id: 4, tipo: 'pack', sku_kit: 'PACK-2X-USBC', nome_kit: 'Pack 2x Cabo USB-C 60W 1m', custo_embalagem: 1.5, custo_operacional: 1.5, ativo: true, condicao: 'new', itens: [{ produto_id: 6, quantidade: 2 }] },
  ]

  const precos = [
    [1, null, 1, 89.9], [1, null, 3, 74.9], [2, null, 1, 79.9], [3, null, 2, 229.9], [4, null, 1, 219.9],
    [5, null, 1, 34.9], [6, null, 1, 29.9], [7, null, 2, 199.9], [8, null, 1, 299.9], [8, null, 3, 269.9],
    [9, null, 1, 54.9], [10, null, 1, 69.9], [11, null, 1, 119.9], [12, null, 1, 69.9],
    [null, 1, 2, 329.9], [null, 1, 3, 279.9], [null, 2, 2, 449.9], [null, 3, 1, 79.9], [null, 4, 1, 54.9],
  ].map(([produto_id, kit_id, canal_id, preco_venda], i) => ({ id: i + 1, produto_id, kit_id, canal_id, preco_venda, frete_venda: preco_venda >= 79 ? 22.9 : 0 }))

  const clientes = [
    { id: 1, nome: 'Ana Paula Ferreira', telefone_whatsapp: '11987654321', email: 'ana.ferreira@email.com', cpf_cnpj: '123.456.789-09', cidade: 'São Paulo', uf: 'SP', aceite_comunicacao: true },
    { id: 2, nome: 'Carlos Eduardo Lima', telefone_whatsapp: '21998877665', email: 'carlos.lima@email.com', cpf_cnpj: '', cidade: 'Rio de Janeiro', uf: 'RJ', aceite_comunicacao: true },
    { id: 3, nome: 'Escritório Contábil Souza ME', telefone_whatsapp: '31991234567', email: 'compras@souzacontabil.com.br', cpf_cnpj: '12.345.678/0001-90', cidade: 'Belo Horizonte', uf: 'MG', aceite_comunicacao: false },
    { id: 4, nome: 'Juliana Martins', telefone_whatsapp: '41988112233', email: 'ju.martins@email.com', cpf_cnpj: '', cidade: 'Curitiba', uf: 'PR', aceite_comunicacao: true },
    { id: 5, nome: 'Rafael Oliveira', telefone_whatsapp: '51997654321', email: 'rafa.oli@email.com', cpf_cnpj: '', cidade: 'Porto Alegre', uf: 'RS', aceite_comunicacao: false },
  ]

  const contatos = [
    { id: 1, categoria: 'fornecedor', nome_fantasia: 'InfoDistribuidora Ltda', cnpj_cpf: '11.222.333/0001-44', telefone_whatsapp: '11933334444', email: 'vendas@infodistribuidora.com.br', prazo_entrega_dias: 5, condicao_pagamento: '28 dias no boleto', observacoes: 'Periféricos e armazenamento', ativo: true },
    { id: 2, categoria: 'fornecedor', nome_fantasia: 'Cabos & Cia Importadora', cnpj_cpf: '22.333.444/0001-55', telefone_whatsapp: '11955556666', email: 'pedidos@caboscia.com.br', prazo_entrega_dias: 7, condicao_pagamento: 'PIX ou 14/28 dias', observacoes: 'Cabos, carregadores e acessórios', ativo: true },
    { id: 3, categoria: 'logistica', nome_fantasia: 'Rápido Entregas Express', cnpj_cpf: '33.444.555/0001-66', telefone_whatsapp: '11977778888', email: 'coleta@rapidoentregas.com.br', prazo_entrega_dias: 2, condicao_pagamento: 'Quinzenal', observacoes: 'Coleta diária capital e região', ativo: true },
  ]

  const db = {
    seq: {}, produtos, canais, kits, precos, clientes, contatos,
    vendas: [], orcamentos: [], lancamentos: [], movimentos: [], compras: [], devolucoes: [], notificacoes: [],
    configuracoes: { taxa_nota_fiscal_pct: '6', qtd_publicada_sem_estoque: '10', faixa_bronze: '100', faixa_prata: '500', faixa_ouro: '1000', saldo_inicial_caixa: '5000', ml_dias_repasse: '14' },
    usuarios: [{ id: 1, nome: 'Usuário Demonstração', email: 'demo@techstore.com', perfil: 'admin', ativo: true }],
  }

  // Estoque inicial vira movimentos no extrato
  produtos.forEach((x) => {
    if (x.estoque_atual > 0) db.movimentos.push({ id: proximo(db, 'movimentos'), criado_em: `${dia(-90)}T09:00:00`, produto_id: x.id, origem_tipo: 'importacao', origem_id: null, kit_id: null, quantidade: x.estoque_atual, saldo_apos: x.estoque_atual, custo_unitario: x.custo_atual, usuario: 'Sistema', observacao: 'Saldo inicial' })
  })

  // Vendas históricas distribuídas nos últimos 84 dias
  const vendasSemente = [
    [-82, 1, 1, [[8, null, 1, 299.9]]],
    [-75, 2, 2, [[null, 1, 1, 329.9]]],
    [-68, 3, 3, [[1, null, 2, 74.9], [2, null, 2, 69.9]]],
    [-60, 5, 1, [[7, null, 1, 199.9]]],
    [-53, 4, 2, [[3, null, 1, 229.9]]],
    [-46, null, 1, [[null, 3, 2, 79.9], [9, null, 2, 54.9]]],
    [-39, 1, 3, [[11, null, 2, 109.9]]],
    [-34, 1, 3, [[null, 1, 1, 279.9]]],
    [-27, 2, 1, [[8, null, 1, 299.9]]],
    [-24, 5, 2, [[7, null, 1, 199.9], [9, null, 1, 54.9]]],
    [-21, 3, 3, [[1, null, 3, 74.9], [2, null, 3, 69.9]]],
    [-17, 4, 1, [[12, null, 2, 69.9]]],
    [-14, 2, 2, [[8, null, 1, 299.9]]],
    [-12, 4, 2, [[null, 2, 1, 449.9]]],
    [-9, null, 1, [[null, 3, 2, 79.9]]],
    [-6, 5, 1, [[1, null, 2, 89.9], [9, null, 1, 54.9]]],
    [-5, 1, 1, [[9, null, 2, 54.9]]],
    [-4, 3, 2, [[7, null, 1, 199.9]]],
    [-3, 5, 2, [[3, null, 1, 229.9]]],
    [-2, 2, 3, [[11, null, 1, 109.9], [12, null, 1, 64.9]]],
    [-1, null, 1, [[5, null, 2, 34.9]]],
    [-1, 4, 1, [[10, null, 1, 69.9]]],
    [0, 3, 3, [[null, 1, 2, 279.9]]],
    [0, 1, 2, [[8, null, 1, 299.9]]],
  ]
  vendasSemente.forEach(([d, cliente_id, canal_id, itens], i) => {
    registrarVenda(db, {
      cliente_id,
      canal_id,
      itens: itens.map(([produto_id, kit_id, quantidade, preco_unitario]) => ({ produto_id, kit_id, quantidade, preco_unitario })),
      data: dia(d),
      recebido: d < -2,
      pedido_externo_id: canal_id !== 3 ? `20000${8812340 + i * 17}` : null,
      ja_lida: i < vendasSemente.length - 3,
      silenciosa: true,
    })
  })

  // Lançamentos financeiros (despesas)
  const lanc = (tipo, categoria, descricao, valor, venc, pago) => db.lancamentos.push({ id: proximo(db, 'lancamentos'), tipo, categoria, descricao, valor, data_vencimento: venc, data_pagamento: pago ? venc : null, status: pago ? 'pago' : 'pendente', origem_tipo: 'manual', origem_id: null })
  lanc('pagar', 'Aluguel', 'Aluguel do depósito', 1200, dia(-15), true)
  lanc('pagar', 'Serviços', 'Honorários contábeis', 350, dia(-10), true)
  lanc('pagar', 'Fornecedores', 'Boleto InfoDistribuidora — parcela 2/3', 1480.5, dia(3), false)
  lanc('pagar', 'Embalagens', 'Caixas e plástico bolha', 260, dia(5), false)
  lanc('pagar', 'Internet', 'Internet fibra', 129.9, dia(-1), false)
  lanc('receber', 'Vendas', 'Pedido corporativo — Escritório Souza', 890, dia(6), false)

  // Pedidos de compra
  db.compras.push({ id: proximo(db, 'compras'), contato_id: 2, status: 'em_transito', data_pedido: dia(-4), previsao_entrega: dia(2), valor_frete: 35, observacao: '', itens: [{ produto_id: 6, quantidade: 40, custo_unitario: 14.5 }, { produto_id: 10, quantidade: 20, custo_unitario: 44 }] })
  db.compras.push({ id: proximo(db, 'compras'), contato_id: 1, status: 'orcado', data_pedido: dia(0), previsao_entrega: dia(10), valor_frete: 0, observacao: 'Cotação para reposição', itens: [{ produto_id: 4, quantidade: 10, custo_unitario: 135 }] })

  // Orçamentos
  db.orcamentos.push({ id: proximo(db, 'orcamentos'), status: 'enviado', cliente_id: 3, canal_id: 3, desconto: 20, frete: 0, observacao: 'Montagem de 3 estações de trabalho', criado_em: `${dia(-1)}T14:20:00`, enviado_em: `${dia(-1)}T14:30:00`, itens: [{ produto_id: null, kit_id: 1, quantidade: 3, preco_unitario: 279.9 }, { produto_id: 5, kit_id: null, quantidade: 3, preco_unitario: 29.9 }] })
  db.orcamentos.push({ id: proximo(db, 'orcamentos'), status: 'rascunho', cliente_id: 4, canal_id: 3, desconto: 0, frete: 0, observacao: '', criado_em: `${dia(0)}T10:05:00`, itens: [{ produto_id: 8, kit_id: null, quantidade: 1, preco_unitario: 269.9 }] })
  return db
}

function proximo(db, tabela) {
  db.seq[tabela] = (db.seq[tabela] || 0) + 1
  return db.seq[tabela]
}

// ---------------------------------------------------------------- persistência
let DB = null
function carregar() {
  if (DB) return DB
  try { DB = JSON.parse(localStorage.getItem(CHAVE)) } catch { DB = null }
  if (!DB) { DB = semente(); salvar() }
  return DB
}
function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(DB)) } catch { /* sem storage */ } }
export function resetarDemo() { DB = semente(); salvar() }

// ---------------------------------------------------------------- regras
const prod = (db, id) => db.produtos.find((x) => x.id === Number(id))
const kitDe = (db, id) => db.kits.find((x) => x.id === Number(id))
const canalDe = (db, id) => db.canais.find((x) => x.id === Number(id))
function reservadoDe(db, produto_id) {
  let total = 0
  for (const o of db.orcamentos) {
    if (o.status !== 'enviado') continue
    for (const i of o.itens) {
      for (const c of componentes(db, i)) {
        if (c.produto_id === Number(produto_id)) total += c.quantidade
      }
    }
  }
  return total
}
const disponivel = (db, x) => n(x.estoque_atual) - reservadoDe(db, x.id)
function kitDisponivel(db, k) {
  if (!k.itens.length) return 0
  return Math.max(0, Math.min(...k.itens.map((i) => Math.floor(Math.max(0, disponivel(db, prod(db, i.produto_id))) / i.quantidade))))
}
const kitCusto = (db, k) => r2(k.itens.reduce((s, i) => s + n(prod(db, i.produto_id).custo_atual) * i.quantidade, 0))
const nfPct = (db) => n(db.configuracoes.taxa_nota_fiscal_pct)

function custoItem(db, produto_id, kit_id) {
  if (kit_id) { const k = kitDe(db, kit_id); return { custo: kitCusto(db, k), embalagem: n(k.custo_embalagem), operacional: n(k.custo_operacional) } }
  const p = prod(db, produto_id)
  return { custo: n(p.custo_atual), embalagem: n(p.custo_embalagem), operacional: n(p.custo_operacional) }
}

function faixa(margemPct, canal) {
  if (margemPct <= 0) return 'prejuizo'
  if (margemPct <= n(canal?.margem_minima_pct)) return 'abaixo_minimo'
  if (margemPct < 10) return 'apertada'
  return 'saudavel'
}

function calcular(db, { canal_id, custo, embalagem, custo_operacional, frete, preco_final, comissao_pct, margem_alvo_rs }) {
  const canal = canalDe(db, canal_id) || db.canais[0]
  const com = comissao_pct != null && comissao_pct !== '' ? n(comissao_pct) : n(canal.comissao_pct)
  const nf = nfPct(db)
  const fixos = n(custo) + n(embalagem) + n(custo_operacional) + n(frete)
  const pf = n(preco_final)
  const comissao_rs = r2(pf * com / 100), taxa_nf_rs = r2(pf * nf / 100)
  const custo_total = r2(fixos + comissao_rs + taxa_nf_rs)
  const margem_rs = r2(pf - custo_total)
  const margem_pct = pf ? r2(margem_rs / pf * 100) : 0
  const precoMeta = (meta) => { const d = 1 - (com + nf + meta) / 100; return d > 0 ? r2(fixos / d) : null }
  let preco_para_margem_rs = null
  if (margem_alvo_rs != null && margem_alvo_rs !== '' && n(margem_alvo_rs) > 0) {
    const d = 1 - (com + nf) / 100
    preco_para_margem_rs = d > 0 ? r2((fixos + n(margem_alvo_rs)) / d) : null
  }
  return {
    parametros: { custo: n(custo), comissao_pct: com, taxa_nf_pct: nf, embalagem: n(embalagem), custo_operacional: n(custo_operacional), frete: n(frete) },
    resultado: { preco_final: pf, custo: n(custo), comissao_rs, taxa_nf_rs, embalagem: n(embalagem), custo_operacional: n(custo_operacional), frete: n(frete), custo_total, margem_rs, margem_pct, markup_pct: n(custo) ? r2((pf / n(custo) - 1) * 100) : 0, faixa: faixa(margem_pct, canal) },
    metas: [0, 10, 15, 20, 25].map((meta_pct) => ({ meta_pct, preco: precoMeta(meta_pct) })),
    preco_para_margem_rs,
  }
}

function precoSugerido(db, canal_id, produto_id, kit_id) {
  const canal = canalDe(db, canal_id)
  const p = db.precos.find((x) => x.canal_id === Number(canal_id) && (kit_id ? x.kit_id === Number(kit_id) : x.produto_id === Number(produto_id)))
  if (p) return { preco_unitario: p.preco_venda, comissao_pct: canal?.comissao_pct ?? 0, frete_venda: p.frete_venda ?? 0 }
  const c = custoItem(db, produto_id, kit_id)
  const calc = calcular(db, { canal_id, custo: c.custo, embalagem: c.embalagem, custo_operacional: c.operacional, frete: 0, preco_final: 0 })
  return { preco_unitario: calc.metas[3].preco, comissao_pct: canal?.comissao_pct ?? 0, frete_venda: 0 }
}

function movimentar(db, produto_id, quantidade, origem_tipo, origem_id, observacao, kit_id = null) {
  const p = prod(db, produto_id)
  p.estoque_atual = n(p.estoque_atual) + quantidade
  db.movimentos.push({ id: proximo(db, 'movimentos'), criado_em: agoraISO(), produto_id: p.id, origem_tipo, origem_id, kit_id, quantidade, saldo_apos: p.estoque_atual, custo_unitario: p.custo_atual, usuario: 'Usuário Demonstração', observacao: observacao || null })
}

// Componentes físicos de um item (kits baixam cada peça)
function componentes(db, item) {
  if (item.kit_id) return kitDe(db, item.kit_id).itens.map((i) => ({ produto_id: i.produto_id, quantidade: i.quantidade * n(item.quantidade), kit_id: item.kit_id }))
  return [{ produto_id: Number(item.produto_id), quantidade: n(item.quantidade), kit_id: null }]
}

function registrarVenda(db, { cliente_id, canal_id, itens, desconto = 0, frete = 0, taxas: taxasInformadas = null, baixar_estoque = true, data, hora = null, data_recebimento = null, recebido = true, pedido_externo_id = null, observacao = null, ja_lida = false, silenciosa = false }) {
  const canal = canalDe(db, canal_id)
  const id = proximo(db, 'vendas')
  const linhas = itens.map((i) => {
    const c = custoItem(db, i.produto_id, i.kit_id)
    const ref = i.kit_id ? kitDe(db, i.kit_id) : prod(db, i.produto_id)
    return { produto_id: i.produto_id ? Number(i.produto_id) : null, kit_id: i.kit_id ? Number(i.kit_id) : null, sku: ref.sku || ref.sku_kit, nome: ref.nome || ref.nome_kit, quantidade: n(i.quantidade), preco_unitario: n(i.preco_unitario), custo_unitario: c.custo, extras: (c.embalagem + c.operacional) * n(i.quantidade) }
  })
  const valor_bruto = r2(linhas.reduce((s, l) => s + l.quantidade * l.preco_unitario, 0))
  const base = valor_bruto - n(desconto)
  const taxas = taxasInformadas != null && taxasInformadas !== '' ? r2(n(taxasInformadas)) : r2(base * n(canal.comissao_pct) / 100)
  const taxa_nf = r2(base * nfPct(db) / 100)
  const custo_produtos = r2(linhas.reduce((s, l) => s + l.quantidade * l.custo_unitario, 0))
  const custos_extras = r2(linhas.reduce((s, l) => s + l.extras, 0))
  const valor_liquido = r2(base - taxas - n(frete))
  const margem_rs = r2(valor_liquido - taxa_nf - custo_produtos - custos_extras)
  const dataVenda = hora || (!data && !silenciosa ? agoraISO().slice(0, 19) : `${data || dia(0)}T${String(9 + (id % 9)).padStart(2, '0')}:${String((id * 7) % 60).padStart(2, '0')}:00`)
  const venda = { id, data_venda: dataVenda, canal_id: canal.id, cliente_id: cliente_id ? Number(cliente_id) : null, pedido_externo_id, status: 'confirmada', valor_bruto, desconto: n(desconto), taxas, taxa_nf, frete: n(frete), custo_produtos, custos_extras, valor_liquido, margem_rs, observacao, itens: linhas.map(({ extras, ...l }) => l) }
  db.vendas.push(venda)
  if (baixar_estoque !== false) {
    itens.forEach((i) => componentes(db, i).forEach((c) => movimentar(db, c.produto_id, -c.quantidade, 'venda', id, null, c.kit_id)))
  }
  const venc = recebido ? (data_recebimento || data || dia(0)) : (data_recebimento || dia(canal.tipo_conector === 'mercado_livre' ? n(db.configuracoes.ml_dias_repasse) : 0))
  db.lancamentos.push({ id: proximo(db, 'lancamentos'), tipo: 'receber', categoria: 'Vendas', descricao: `Venda #${id} — ${canal.nome}`, valor: valor_liquido, data_vencimento: venc, data_pagamento: recebido ? venc : null, status: recebido ? 'pago' : 'pendente', origem_tipo: 'venda', origem_id: id })
  const resumo = linhas.map((l) => `${l.quantidade}× ${l.nome}`).join(', ')
  const notif = {
    id: venda.id,
    venda_id: venda.id,
    criado_em: venda.data_venda,
    canal: canal.nome,
    codigo_canal: canal.codigo,
    cliente: nomeCliente(db, venda.cliente_id) || (pedido_externo_id ? `ML #${pedido_externo_id}` : 'Consumidor final'),
    pedido_externo_id,
    valor_bruto,
    margem_rs,
    resumo,
    lida: Boolean(ja_lida),
  }
  ;(db.notificacoes ||= []).push(notif)
  if (!silenciosa && typeof window !== 'undefined') {
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('erp:nova-venda', { detail: notif }))
      window.dispatchEvent(new Event('erp:dados-atualizados'))
    }, 0)
  }
  return venda
}

// ---------------------------------------------------------------- serializadores
function produtoOut(db, x) {
  return { ...x, estoque_reservado: reservadoDe(db, x.id), disponivel: disponivel(db, x) }
}
function kitOut(db, k) {
  return {
    ...k, custo: kitCusto(db, k), disponivel: kitDisponivel(db, k), imagem_url: null, anuncios: [],
    itens: k.itens.map((i) => { const p = prod(db, i.produto_id); return { produto_id: p.id, sku: p.sku, nome: p.nome, marca: p.marca, quantidade: i.quantidade, disponivel: disponivel(db, p), custo_atual: p.custo_atual } }),
    precos: db.precos.filter((p) => p.kit_id === k.id).map((p) => ({ canal_id: p.canal_id, canal: canalDe(db, p.canal_id).nome, preco_venda: p.preco_venda })),
  }
}
const nomeCliente = (db, id) => db.clientes.find((c) => c.id === id)?.nome || null
function vendaOut(db, v) {
  return { ...v, canal: canalDe(db, v.canal_id).nome, cliente: nomeCliente(db, v.cliente_id) }
}
function clienteOut(db, c) {
  const vs = db.vendas.filter((v) => v.cliente_id === c.id && v.status !== 'cancelada')
  const total = r2(vs.reduce((s, v) => s + v.valor_bruto, 0))
  const cfg = db.configuracoes
  const fx = total >= n(cfg.faixa_ouro) ? 'ouro' : total >= n(cfg.faixa_prata) ? 'prata' : total >= n(cfg.faixa_bronze) ? 'bronze' : null
  const datas = vs.map((v) => v.data_venda).sort()
  return { ...c, compras: vs.length, total_gasto: total, primeira_compra: datas[0] || null, ultima_compra: datas[datas.length - 1] || null, faixa: fx }
}
function orcamentoOut(db, o) {
  const canal = canalDe(db, o.canal_id)
  let custoTotal = 0
  const itens = o.itens.map((i) => {
    const c = custoItem(db, i.produto_id, i.kit_id)
    const ref = i.kit_id ? kitDe(db, i.kit_id) : prod(db, i.produto_id)
    const calc = calcular(db, { canal_id: o.canal_id, custo: c.custo, embalagem: c.embalagem, custo_operacional: c.operacional, frete: 0, preco_final: i.preco_unitario })
    custoTotal += calc.resultado.custo_total * n(i.quantidade)
    return { ...i, tipo: i.kit_id ? 'kit' : 'produto', sku: ref.sku || ref.sku_kit, nome: ref.nome || ref.nome_kit, disponivel: i.kit_id ? kitDisponivel(db, ref) : disponivel(db, ref), margem_unitaria: calc.resultado.margem_rs, faixa: calc.resultado.faixa }
  })
  const valor_total = r2(itens.reduce((s, i) => s + n(i.quantidade) * n(i.preco_unitario), 0) - n(o.desconto))
  const margem_rs = r2(valor_total - custoTotal - n(o.frete))
  const margem_pct = valor_total ? r2(margem_rs / valor_total * 100) : 0
  const fx = faixa(margem_pct, canal)
  return { ...o, itens, cliente: nomeCliente(db, o.cliente_id), canal: canal?.nome, valor_total, margem_estimada: margem_rs, margem_estimada_pct: margem_pct, analise: { margem_rs, margem_pct, faixa: fx, alerta: ['prejuizo', 'abaixo_minimo'].includes(fx) } }
}

// ---------------------------------------------------------------- rotas
const filtrarTexto = (lista, q, campos) => {
  if (!q) return lista
  const t = q.toLowerCase()
  return lista.filter((x) => campos.some((c) => String(x[c] || '').toLowerCase().includes(t)))
}
const naoDisponivel = () => { throw new Error('Recurso indisponível na versão de demonstração.') }

const rotas = [
  ['POST', '/auth/login', () => ({ token: 'demo-token', usuario: { id: 1, nome: 'Usuário Demonstração', email: 'demo@techstore.com', perfil: 'admin' } })],
  ['GET', '/auth/me', () => ({ id: 1, nome: 'Usuário Demonstração', email: 'demo@techstore.com', perfil: 'admin' })],

  ['GET', '/painel', (db) => {
    const mes = dia(0).slice(0, 7)
    const vm = db.vendas.filter((v) => v.status !== 'cancelada' && v.data_venda.startsWith(mes))
    const fat = r2(vm.reduce((s, v) => s + v.valor_bruto, 0)), mg = r2(vm.reduce((s, v) => s + v.margem_rs, 0))
    const pagos = db.lancamentos.filter((l) => l.status === 'pago')
    const sinal = (l) => (l.tipo === 'receber' ? 1 : -1) * l.valor
    const pendentes = db.lancamentos.filter((l) => l.status === 'pendente')
    const orcEnv = db.orcamentos.filter((o) => o.status === 'enviado')
    return {
      produtos_abaixo_minimo: db.produtos.filter((p) => disponivel(db, p) < p.estoque_minimo).length,
      produtos_negativos: db.produtos.filter((p) => p.estoque_atual < 0).length,
      valor_estoque: r2(db.produtos.reduce((s, p) => s + Math.max(0, p.estoque_atual) * p.custo_atual, 0)),
      orcamentos_enviados: orcEnv.length, orcamentos_enviados_valor: r2(orcEnv.reduce((s, o) => s + orcamentoOut(db, o).valor_total, 0)),
      vendas_mes: vm.length, faturamento_mes: fat, margem_mes: mg, margem_mes_pct: fat ? r2(mg / fat * 100) : 0,
      saldo_atual: r2(n(db.configuracoes.saldo_inicial_caixa) + pagos.reduce((s, l) => s + sinal(l), 0)),
      entradas_mes: r2(pagos.filter((l) => l.tipo === 'receber' && l.data_pagamento.startsWith(mes)).reduce((s, l) => s + l.valor, 0)),
      saidas_mes: r2(pagos.filter((l) => l.tipo === 'pagar' && l.data_pagamento.startsWith(mes)).reduce((s, l) => s + l.valor, 0)),
      a_vencer_7_dias: pendentes.filter((l) => l.data_vencimento >= dia(0) && l.data_vencimento <= dia(7)),
      vencidos: pendentes.filter((l) => l.data_vencimento < dia(0)).length,
      erros_sincronizacao: 0,
    }
  }],

  ['GET', '/painel/vendas-periodo', (db, q) => {
    const periodo = ['7d', '30d', '90d'].includes(q.periodo) ? q.periodo : '30d'
    const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
    const cfg = periodo === '7d'
      ? { diasTotal: 7, passo: 1, qtd: 7 }
      : periodo === '90d'
        ? { diasTotal: 84, passo: 7, qtd: 12 }
        : { diasTotal: 30, passo: 2, qtd: 15 }
    const ativas = db.vendas.filter((v) => v.status !== 'cancelada')
    const buckets = []
    for (let i = cfg.qtd - 1; i >= 0; i--) {
      const fimOff = -(i * cfg.passo)
      const iniOff = fimOff - cfg.passo + 1
      const inicio = dia(iniOff)
      const fim = dia(fimOff)
      const doBucket = ativas.filter((v) => {
        const d = v.data_venda.slice(0, 10)
        return d >= inicio && d <= fim
      })
      buckets.push({
        inicio,
        fim,
        rotulo: inicio === fim ? (fim === dia(0) ? 'Hoje' : ddmm(fim)) : ddmm(fim),
        intervalo: inicio === fim ? ddmm(inicio) : `${ddmm(inicio)} a ${ddmm(fim)}`,
        faturamento: r2(doBucket.reduce((s, v) => s + v.valor_bruto, 0)),
        margem: r2(doBucket.reduce((s, v) => s + v.margem_rs, 0)),
        vendas: doBucket.length,
      })
    }
    const inicioGeral = buckets[0].inicio
    const fimGeral = dia(0)
    const noPeriodo = ativas.filter((v) => {
      const d = v.data_venda.slice(0, 10)
      return d >= inicioGeral && d <= fimGeral
    })
    const total_bruto = r2(noPeriodo.reduce((s, v) => s + v.valor_bruto, 0))
    const total_margem = r2(noPeriodo.reduce((s, v) => s + v.margem_rs, 0))
    const quantidade_vendas = noPeriodo.length
    const antIni = dia(-cfg.diasTotal * 2 + 1)
    const antFim = dia(-cfg.diasTotal)
    const anterior = r2(ativas.filter((v) => {
      const d = v.data_venda.slice(0, 10)
      return d >= antIni && d <= antFim
    }).reduce((s, v) => s + v.valor_bruto, 0))
    const variacao_pct = anterior > 0 ? r2(((total_bruto - anterior) / anterior) * 100) : null
    const por_canal = db.canais.map((c) => {
      const vc = noPeriodo.filter((v) => v.canal_id === c.id)
      const faturamento = r2(vc.reduce((s, v) => s + v.valor_bruto, 0))
      return {
        id: c.id,
        nome: c.nome,
        codigo: c.codigo,
        faturamento,
        margem: r2(vc.reduce((s, v) => s + v.margem_rs, 0)),
        vendas: vc.length,
        pct: total_bruto ? r2((faturamento / total_bruto) * 100) : 0,
      }
    }).sort((a, b) => b.faturamento - a.faturamento)
    const ultimas_vendas = ativas.slice().sort((a, b) => b.id - a.id).slice(0, 5).map((v) => ({
      id: v.id,
      data_venda: v.data_venda,
      canal: canalDe(db, v.canal_id).nome,
      cliente: nomeCliente(db, v.cliente_id),
      pedido_externo_id: v.pedido_externo_id,
      valor_bruto: v.valor_bruto,
      margem_rs: v.margem_rs,
      resumo: v.itens.map((i) => `${i.quantidade}× ${i.nome}`).join(', '),
    }))
    return {
      periodo,
      inicio: inicioGeral,
      fim: fimGeral,
      total_bruto,
      total_margem,
      margem_pct: total_bruto ? r2((total_margem / total_bruto) * 100) : 0,
      quantidade_vendas,
      ticket_medio: quantidade_vendas ? r2(total_bruto / quantidade_vendas) : 0,
      variacao_pct,
      serie: buckets,
      por_canal,
      ultimas_vendas,
    }
  }],

  ['GET', '/produtos', (db, q) => {
    let l = filtrarTexto(db.produtos, q.q, ['sku', 'nome', 'marca', 'tipo'])
    if (q.situacao === 'abaixo_minimo') l = l.filter((p) => disponivel(db, p) < p.estoque_minimo)
    if (q.situacao === 'negativo') l = l.filter((p) => p.estoque_atual < 0)
    if (q.situacao === 'sem_estoque' || q.situacao === 'zerado') l = l.filter((p) => disponivel(db, p) <= 0)
    if (q.situacao === 'inativos') l = l.filter((p) => !p.ativo)
    return { total: l.length, itens: l.map((p) => produtoOut(db, p)) }
  }],
  ['GET', '/produtos/:id', (db, q, b, [id]) => produtoOut(db, prod(db, id))],
  ['POST', '/produtos', (db, q, b) => {
    const x = { aplicacoes: [], codigos: [], fotos: [], videos: [], estoque_reservado: 0, estoque_atual: 0, ativo: true, ...b, id: Math.max(0, ...db.produtos.map((p) => p.id)) + 1 }
    const inicial = n(b.estoque_inicial ?? b.estoque_atual)
    x.estoque_atual = 0
    db.produtos.push(x)
    if (inicial) movimentar(db, x.id, inicial, 'ajuste', null, 'Estoque inicial')
    return produtoOut(db, x)
  }],
  ['PUT', '/produtos/:id', (db, q, b, [id]) => { const x = prod(db, id); const { estoque_atual, estoque_reservado, ...resto } = b; Object.assign(x, resto); return produtoOut(db, x) }],
  ['POST', '/produtos/:id/*', naoDisponivel], ['PUT', '/produtos/:id/*', naoDisponivel], ['DELETE', '/produtos/:id/*', naoDisponivel],

  ['GET', '/itens/busca', (db, q) => {
    const t = (q.q || '').toLowerCase()
    const ps = db.produtos.filter((p) => p.ativo && (p.sku + p.nome + p.marca).toLowerCase().includes(t)).map((p) => ({ tipo: 'produto', id: p.id, sku: p.sku, nome: p.nome, custo: p.custo_atual, embalagem: p.custo_embalagem, custo_operacional: p.custo_operacional, disponivel: disponivel(db, p), imagem_url: null }))
    const ks = db.kits.filter((k) => (k.sku_kit + k.nome_kit).toLowerCase().includes(t)).map((k) => ({ tipo: 'kit', tipo_kit: k.tipo, id: k.id, sku: k.sku_kit, nome: k.nome_kit, custo: kitCusto(db, k), embalagem: k.custo_embalagem, custo_operacional: k.custo_operacional, disponivel: kitDisponivel(db, k), imagem_url: null }))
    return [...ps, ...ks].slice(0, 15)
  }],

  ['GET', '/kits', (db, q) => filtrarTexto(db.kits, q.q, ['sku_kit', 'nome_kit']).filter((k) => !q.tipo || k.tipo === q.tipo).map((k) => kitOut(db, k))],
  ['GET', '/kits/:id', (db, q, b, [id]) => kitOut(db, kitDe(db, id))],
  ['POST', '/kits', (db, q, b) => { const k = { ...b, id: Math.max(0, ...db.kits.map((x) => x.id)) + 1 }; db.kits.push(k); return kitOut(db, k) }],
  ['PUT', '/kits/:id', (db, q, b, [id]) => { const k = kitDe(db, id); Object.assign(k, b); return kitOut(db, k) }],
  ['POST', '/kits/packs-lote', naoDisponivel],
  ['GET', '/kits/:id/preparar-anuncio', naoDisponivel],

  ['GET', '/canais', (db) => db.canais],
  ['PUT', '/canais/:id', (db, q, b, [id]) => Object.assign(canalDe(db, id), b)],

  ['GET', '/estoque/extrato', (db, q) => db.movimentos
    .filter((m) => (!q.produto_id || m.produto_id === Number(q.produto_id)) && (!q.origem_tipo || m.origem_tipo === q.origem_tipo) && (!q.inicio || m.criado_em.slice(0, 10) >= q.inicio) && (!q.fim || m.criado_em.slice(0, 10) <= q.fim))
    .slice().reverse().map((m) => { const p = prod(db, m.produto_id); return { ...m, sku: p.sku, nome: p.nome } })],
  ['POST', '/estoque/movimentar', (db, q, b) => {
    const qtd = n(b.quantidade)
    const p = prod(db, b.produto_id)
    const delta = b.tipo === 'saida' || b.tipo === 'perda' ? -Math.abs(qtd) : b.tipo === 'ajuste' || b.tipo === 'inventario' ? qtd - p.estoque_atual : Math.abs(qtd)
    movimentar(db, p.id, delta, b.tipo || 'ajuste', null, b.observacao)
    return produtoOut(db, p)
  }],
  ['GET', '/estoque/sugestao-compra', (db) => db.produtos.filter((p) => disponivel(db, p) < p.estoque_minimo).map((p) => ({ produto_id: p.id, sku: p.sku, nome: p.nome, disponivel: disponivel(db, p), estoque_minimo: p.estoque_minimo, sugerido: p.estoque_minimo * 2 - disponivel(db, p), custo_atual: p.custo_atual, fornecedor_id: p.fornecedor_id, fornecedor: db.contatos.find((c) => c.id === p.fornecedor_id)?.nome_fantasia || null }))],
  ['GET', '/estoque/reservas', (db) => {
    const lista = []
    db.orcamentos.filter((o) => o.status === 'enviado').forEach((o) => {
      o.itens.forEach((i, idx) => {
        componentes(db, i).forEach((c) => {
          const p = prod(db, c.produto_id)
          lista.push({ reserva_id: `${o.id}-${c.produto_id}-${idx}`, orcamento_id: o.id, enviado_em: o.enviado_em, cliente: nomeCliente(db, o.cliente_id), sku: p.sku, nome: p.nome, quantidade: c.quantidade })
        })
      })
    })
    return lista
  }],

  ['GET', '/compras', (db, q) => db.compras.filter((c) => !q.status || c.status === q.status).slice().reverse().map((c) => compraOut(db, c))],
  ['POST', '/compras', (db, q, b) => { const c = { ...b, id: proximo(db, 'compras'), status: 'orcado', data_pedido: b.data_pedido || dia(0) }; db.compras.push(c); return compraOut(db, c) }],
  ['PUT', '/compras/:id', (db, q, b, [id]) => { const c = db.compras.find((x) => x.id === Number(id)); Object.assign(c, b); return compraOut(db, c) }],
  ['POST', '/compras/:id/status', (db, q, b, [id]) => { const c = db.compras.find((x) => x.id === Number(id)); c.status = b.status; return compraOut(db, c) }],
  ['POST', '/compras/:id/receber', (db, q, b, [id]) => {
    const c = db.compras.find((x) => x.id === Number(id))
    c.itens.forEach((i) => { const p = prod(db, i.produto_id); p.custo_atual = r2(i.custo_unitario); movimentar(db, p.id, n(i.quantidade), 'compra', c.id, 'Recebimento de pedido') })
    c.status = 'recebido'
    const out = compraOut(db, c)
    if (b.gerar_conta_pagar !== false) {
      db.lancamentos.push({ id: proximo(db, 'lancamentos'), tipo: 'pagar', categoria: 'Fornecedores', descricao: `Pedido de compra #${c.id} — ${out.fornecedor || 'Fornecedor'}`, valor: out.valor_total, data_vencimento: b.primeiro_vencimento || dia(28), data_pagamento: null, status: 'pendente', origem_tipo: 'compra', origem_id: c.id })
    }
    return out
  }],

  ['GET', '/contatos', (db, q) => filtrarTexto(db.contatos, q.q, ['nome_fantasia', 'cnpj_cpf', 'email', 'observacoes']).filter((c) => !q.categoria || c.categoria === q.categoria)],
  ['POST', '/contatos', (db, q, b) => { const c = { ...b, id: Math.max(0, ...db.contatos.map((x) => x.id)) + 1 }; db.contatos.push(c); return c }],
  ['PUT', '/contatos/:id', (db, q, b, [id]) => Object.assign(db.contatos.find((x) => x.id === Number(id)), b)],

  ['GET', '/clientes', (db, q) => filtrarTexto(db.clientes, q.q, ['nome', 'email', 'telefone_whatsapp', 'cidade']).map((c) => clienteOut(db, c)).filter((c) => !q.faixa || (q.faixa === 'sem' ? !c.faixa : c.faixa === q.faixa)).sort((a, b) => b.total_gasto - a.total_gasto)],
  ['GET', '/clientes/:id', (db, q, b, [id]) => { const c = db.clientes.find((x) => x.id === Number(id)); return { cliente: clienteOut(db, c), compras: db.vendas.filter((v) => v.cliente_id === c.id).map((v) => vendaOut(db, v)).reverse() } }],
  ['POST', '/clientes', (db, q, b) => { const c = { ...b, id: Math.max(0, ...db.clientes.map((x) => x.id)) + 1 }; db.clientes.push(c); return clienteOut(db, c) }],
  ['PUT', '/clientes/:id', (db, q, b, [id]) => { const c = db.clientes.find((x) => x.id === Number(id)); const { compras, total_gasto, faixa: _f, primeira_compra, ultima_compra, ...resto } = b; Object.assign(c, resto); return clienteOut(db, c) }],

  ['GET', '/vendas', (db, q) => db.vendas
    .filter((v) => (!q.canal_id || v.canal_id === Number(q.canal_id)) && (!q.status || v.status === q.status) && (!q.inicio || v.data_venda.slice(0, 10) >= q.inicio) && (!q.fim || v.data_venda.slice(0, 10) <= q.fim))
    .map((v) => vendaOut(db, v)).reverse()],
  ['POST', '/vendas/simular', (db) => {
    const modelos = [
      { canal_id: 2, cliente_id: 4, itens: [{ produto_id: 7, kit_id: null, quantidade: 1, preco_unitario: 199.9 }] },
      { canal_id: 1, cliente_id: 2, itens: [{ produto_id: 1, kit_id: null, quantidade: 1, preco_unitario: 89.9 }, { produto_id: 12, kit_id: null, quantidade: 1, preco_unitario: 69.9 }] },
      { canal_id: 3, cliente_id: 1, itens: [{ produto_id: null, kit_id: 1, quantidade: 1, preco_unitario: 279.9 }] },
      { canal_id: 2, cliente_id: 5, itens: [{ produto_id: 8, kit_id: null, quantidade: 1, preco_unitario: 299.9 }] },
      { canal_id: 1, cliente_id: null, itens: [{ produto_id: null, kit_id: 3, quantidade: 1, preco_unitario: 79.9 }] },
    ]
    const modelo = modelos[db.vendas.length % modelos.length]
    const pedido_externo_id = modelo.canal_id !== 3 ? `20000${8812600 + db.vendas.length * 13}` : null
    const v = registrarVenda(db, {
      ...modelo,
      hora: agoraISO().slice(0, 19),
      recebido: modelo.canal_id === 3,
      pedido_externo_id,
    })
    return { venda: vendaOut(db, v), notificacao: db.notificacoes[db.notificacoes.length - 1] }
  }],
  ['GET', '/vendas/:id', (db, q, b, [id]) => {
    const v = db.vendas.find((x) => x.id === Number(id))
    const devs = db.devolucoes.filter((d) => d.venda_id === v.id)
    const devolviveis = []
    v.itens.forEach((i) => componentes(db, i).forEach((c) => {
      const p = prod(db, c.produto_id)
      const jaDev = devs.flatMap((d) => d.itens).filter((x) => x.produto_id === p.id).reduce((s, x) => s + x.quantidade, 0)
      const ex = devolviveis.find((x) => x.produto_id === p.id)
      if (ex) ex.quantidade += c.quantidade; else devolviveis.push({ produto_id: p.id, sku: p.sku, nome: p.nome, quantidade: c.quantidade - jaDev })
    }))
    return { ...vendaOut(db, v), devolviveis: v.status === 'cancelada' ? [] : devolviveis, devolucoes: devs }
  }],
  ['POST', '/vendas', (db, q, b) => {
    const v = registrarVenda(db, {
      ...b,
      data: (b.data_venda || '').slice(0, 10) || dia(0),
      data_recebimento: b.data_recebimento ? b.data_recebimento.slice(0, 10) : null,
      recebido: b.ja_recebido ?? true,
      baixar_estoque: b.baixar_estoque !== false,
    })
    return { ...vendaOut(db, v), venda_id: v.id }
  }],
  ['POST', '/vendas/:id/cancelar', (db, q, b, [id]) => {
    const v = db.vendas.find((x) => x.id === Number(id))
    v.status = 'cancelada'
    v.itens.forEach((i) => componentes(db, i).forEach((c) => movimentar(db, c.produto_id, c.quantidade, 'cancelamento', v.id, null, c.kit_id)))
    db.lancamentos.filter((l) => l.origem_tipo === 'venda' && l.origem_id === v.id && l.status === 'pendente').forEach((l) => { l.status = 'cancelado' })
    if (typeof window !== 'undefined') setTimeout(() => window.dispatchEvent(new Event('erp:dados-atualizados')), 0)
    return vendaOut(db, v)
  }],
  ['POST', '/vendas/:id/devolucoes', (db, q, b, [id]) => {
    const v = db.vendas.find((x) => x.id === Number(id))
    const d = { id: proximo(db, 'devolucoes'), venda_id: v.id, criado_em: agoraISO(), motivo: b.motivo, valor_estorno: n(b.valor_estorno), itens: b.itens }
    db.devolucoes.push(d)
    b.itens.forEach((i) => { if (i.destino === 'disponivel') movimentar(db, i.produto_id, n(i.quantidade), 'devolucao', v.id, b.motivo) })
    if (b.gerar_estorno && n(b.valor_estorno) > 0) db.lancamentos.push({ id: proximo(db, 'lancamentos'), tipo: 'pagar', categoria: 'Estornos', descricao: `Estorno venda #${v.id}`, valor: n(b.valor_estorno), data_vencimento: dia(0), data_pagamento: null, status: 'pendente', origem_tipo: 'devolucao', origem_id: d.id })
    v.status = 'devolvida_parcial'
    if (typeof window !== 'undefined') setTimeout(() => window.dispatchEvent(new Event('erp:dados-atualizados')), 0)
    return d
  }],
  ['GET', '/devolucoes', (db) => db.devolucoes.slice().reverse().map((d) => ({ ...d, itens: d.itens.reduce((s, i) => s + n(i.quantidade), 0) }))],

  ['GET', '/notificacoes', (db) => {
    const lista = db.notificacoes || []
    return {
      nao_lidas: lista.filter((x) => !x.lida).length,
      itens: lista.slice().reverse().slice(0, 20),
    }
  }],
  ['POST', '/notificacoes/ler-todas', (db) => {
    ;(db.notificacoes || []).forEach((x) => { x.lida = true })
    return { ok: true }
  }],
  ['POST', '/notificacoes/:id/ler', (db, q, b, [id]) => {
    const item = (db.notificacoes || []).find((x) => x.id === Number(id))
    if (item) item.lida = true
    return { ok: true }
  }],

  ['GET', '/orcamentos', (db, q) => db.orcamentos.filter((o) => !q.status || o.status === q.status).map((o) => ({ ...orcamentoOut(db, o), itens: o.itens.length })).reverse()],
  ['GET', '/orcamentos/sugerir-preco', (db, q) => precoSugerido(db, q.canal_id, q.produto_id, q.kit_id)],
  ['GET', '/orcamentos/:id', (db, q, b, [id]) => orcamentoOut(db, db.orcamentos.find((x) => x.id === Number(id)))],
  ['POST', '/orcamentos', (db, q, b) => { const o = { ...b, id: proximo(db, 'orcamentos'), status: 'rascunho', criado_em: agoraISO() }; db.orcamentos.push(o); return orcamentoOut(db, o) }],
  ['PUT', '/orcamentos/:id', (db, q, b, [id]) => { const o = db.orcamentos.find((x) => x.id === Number(id)); Object.assign(o, b); return orcamentoOut(db, o) }],
  ['POST', '/orcamentos/:id/:acao', (db, q, b, [id, acao]) => {
    const o = db.orcamentos.find((x) => x.id === Number(id))
    if (acao === 'enviar') { o.status = 'enviado'; o.enviado_em = agoraISO() }
    if (acao === 'voltar-rascunho') o.status = 'rascunho'
    if (acao === 'cancelar') o.status = 'cancelado'
    if (acao === 'aprovar') {
      const v = registrarVenda(db, { cliente_id: o.cliente_id, canal_id: o.canal_id, itens: o.itens, desconto: o.desconto, frete: o.frete, data_recebimento: b.data_recebimento || null, recebido: b.ja_recebido, observacao: `Gerada do orçamento #${o.id}` })
      o.status = 'aprovado'
      return { ...orcamentoOut(db, o), venda_id: v.id }
    }
    return orcamentoOut(db, o)
  }],

  ['POST', '/precificacao/calcular', (db, q, b) => {
    let { custo, embalagem, custo_operacional } = b
    if (b.produto_id || b.kit_id) { const c = custoItem(db, b.produto_id, b.kit_id); custo ??= c.custo; embalagem ??= c.embalagem; custo_operacional ??= c.operacional }
    return calcular(db, { canal_id: b.canal_id, custo, embalagem, custo_operacional, frete: b.frete, preco_final: b.preco_final ?? b.preco_venda, comissao_pct: b.comissao_pct, margem_alvo_rs: b.margem_alvo_rs })
  }],
  ['GET', '/precificacao/precos', (db, q) => db.precos.filter((p) => !q.canal_id || p.canal_id === Number(q.canal_id)).map((p) => {
    const c = custoItem(db, p.produto_id, p.kit_id)
    const ref = p.kit_id ? kitDe(db, p.kit_id) : prod(db, p.produto_id)
    const r = calcular(db, { canal_id: p.canal_id, custo: c.custo, embalagem: c.embalagem, custo_operacional: c.operacional, frete: p.frete_venda, preco_final: p.preco_venda }).resultado
    return { ...p, sku: ref.sku || ref.sku_kit, nome: ref.nome || ref.nome_kit, canal: canalDe(db, p.canal_id).nome, comissao_pct: canalDe(db, p.canal_id).comissao_pct, custo_total: r.custo_total, margem_rs: r.margem_rs, margem_pct: r.margem_pct, faixa: r.faixa }
  }).filter((p) => !q.faixa || p.faixa === q.faixa)],
  ['PUT', '/precificacao/precos', (db, q, b) => {
    const alvo = db.precos.find((p) => p.canal_id === Number(b.canal_id) && (b.kit_id ? p.kit_id === Number(b.kit_id) : p.produto_id === Number(b.produto_id)))
    const dados = { canal_id: Number(b.canal_id), produto_id: b.produto_id || null, kit_id: b.kit_id || null, preco_venda: n(b.preco_venda ?? b.preco_final), frete_venda: n(b.frete_venda ?? b.frete) }
    if (alvo) Object.assign(alvo, dados); else db.precos.push({ id: Math.max(0, ...db.precos.map((p) => p.id)) + 1, ...dados })
    return { ok: true }
  }],

  ['GET', '/financeiro/fluxo', (db, q) => {
    const ini = q.inicio || '0000', fim = q.fim || '9999'
    const ativos = db.lancamentos.filter((l) => l.status !== 'cancelado')
    const pagosPer = ativos.filter((l) => l.status === 'pago' && l.data_pagamento >= ini && l.data_pagamento <= fim)
    const pendPer = ativos.filter((l) => l.status === 'pendente' && l.data_vencimento >= ini && l.data_vencimento <= fim)
    const soma = (l, t) => r2(l.filter((x) => x.tipo === t).reduce((s, x) => s + x.valor, 0))
    const entradas = soma(pagosPer, 'receber'), saidas = soma(pagosPer, 'pagar')
    const dias = {}
    pagosPer.forEach((l) => { const d = (dias[l.data_pagamento] ||= { data: l.data_pagamento, entradas: 0, saidas: 0 }); d[l.tipo === 'receber' ? 'entradas' : 'saidas'] = r2(d[l.tipo === 'receber' ? 'entradas' : 'saidas'] + l.valor) })
    const pagos = ativos.filter((l) => l.status === 'pago')
    const pend = ativos.filter((l) => l.status === 'pendente')
    return {
      entradas, saidas, saldo_periodo: r2(entradas - saidas), a_receber_periodo: soma(pendPer, 'receber'), a_pagar_periodo: soma(pendPer, 'pagar'),
      saldo_inicial: n(db.configuracoes.saldo_inicial_caixa), saldo_atual: r2(n(db.configuracoes.saldo_inicial_caixa) + soma(pagos, 'receber') - soma(pagos, 'pagar')),
      serie: Object.values(dias).sort((a, b) => a.data.localeCompare(b.data)),
      a_vencer_7_dias: pend.filter((l) => l.data_vencimento >= dia(0) && l.data_vencimento <= dia(7)),
      vencidos: pend.filter((l) => l.data_vencimento < dia(0)),
    }
  }],
  ['GET', '/financeiro/lancamentos', (db, q) => filtrarTexto(db.lancamentos, q.q, ['descricao', 'categoria'])
    .filter((l) => (!q.tipo || l.tipo === q.tipo) && (!q.status || l.status === q.status) && (!q.inicio || l.data_vencimento >= q.inicio) && (!q.fim || l.data_vencimento <= q.fim))
    .slice().sort((a, b) => b.data_vencimento.localeCompare(a.data_vencimento))],
  ['POST', '/financeiro/lancamentos', (db, q, b) => {
    const parcelas = Math.max(1, n(b.parcelas) || 1)
    const criados = []
    for (let i = 0; i < parcelas; i++) {
      const d = new Date(`${b.data_vencimento}T12:00:00`); d.setDate(d.getDate() + i * (n(b.intervalo_dias) || 30))
      const venc = d.toISOString().slice(0, 10)
      const l = { id: proximo(db, 'lancamentos'), tipo: b.tipo, categoria: b.categoria, descricao: parcelas > 1 ? `${b.descricao} (${i + 1}/${parcelas})` : b.descricao, valor: r2(n(b.valor) / parcelas), data_vencimento: venc, data_pagamento: b.pago ? venc : null, status: b.pago ? 'pago' : 'pendente', origem_tipo: 'manual', origem_id: null }
      db.lancamentos.push(l); criados.push(l)
    }
    return criados
  }],
  ['POST', '/financeiro/lancamentos/:id/:acao', (db, q, b, [id, acao]) => {
    const l = db.lancamentos.find((x) => x.id === Number(id))
    if (acao === 'pagar' || acao === 'baixar' || acao === 'receber') { l.status = 'pago'; l.data_pagamento = dia(0) }
    if (acao === 'estornar' || acao === 'reabrir') { l.status = 'pendente'; l.data_pagamento = null }
    if (acao === 'cancelar') l.status = 'cancelado'
    return l
  }],

  ['GET', '/configuracoes', (db) => db.configuracoes],
  ['PUT', '/configuracoes', (db, q, b) => Object.assign(db.configuracoes, b)],
  ['GET', '/usuarios', (db) => db.usuarios],
  ['POST', '/usuarios', (db, q, b) => { const u = { ...b, id: db.usuarios.length + 1 }; delete u.senha; db.usuarios.push(u); return u }],
  ['PUT', '/usuarios/:id', (db, q, b, [id]) => { const { senha, ...resto } = b; return Object.assign(db.usuarios.find((u) => u.id === Number(id)), resto) }],

  ['GET', '/marketplace/ml/status', () => ({ configurado: false, conectado: false, conta: null, token_expira_em: null, ultima_importacao: null })],
  ['GET', '/marketplace/ml/anuncios', () => []],
  ['GET', '/marketplace/vinculos', () => []],
  ['GET', '/marketplace/logs', () => []],
  ['GET', '/marketplace/ml/categorias', () => []],
]

function casar(padrao, caminho) {
  const a = padrao.split('/'), b = caminho.split('/')
  if (a[a.length - 1] === '*') { if (b.length < a.length) return null } else if (a.length !== b.length) return null
  const params = []
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '*') break
    if (a[i].startsWith(':')) params.push(decodeURIComponent(b[i]))
    else if (a[i] !== b[i]) return null
  }
  return params
}

export async function requisicaoSimulada(metodo, caminhoCompleto, corpo) {
  await new Promise((ok) => setTimeout(ok, 120)) // pequena latência para parecer real
  const [caminho, busca] = caminhoCompleto.split('?')
  const consulta = Object.fromEntries(new URLSearchParams(busca || ''))
  const db = carregar()
  for (const [m, padrao, fn] of rotas) {
    if (m !== metodo) continue
    const params = casar(padrao, caminho)
    if (!params) continue
    const resultado = fn(db, consulta, corpo || {}, params)
    if (metodo !== 'GET') salvar()
    return JSON.parse(JSON.stringify(resultado ?? null))
  }
  if (metodo === 'GET') return []
  throw new Error('Esta ação não está disponível na versão de demonstração.')
}

function compraOut(db, c) {
  const valor_itens = c.itens.reduce((s, i) => s + n(i.quantidade) * n(i.custo_unitario), 0)
  return {
    ...c,
    fornecedor: db.contatos.find((x) => x.id === Number(c.contato_id))?.nome_fantasia || null,
    valor_total: r2(valor_itens + n(c.valor_frete)),
    itens: c.itens.map((i) => {
      const p = prod(db, i.produto_id)
      const custo_com_frete = valor_itens > 0 && n(c.valor_frete) > 0 ? r2(n(i.custo_unitario) * (1 + n(c.valor_frete) / valor_itens)) : null
      return { ...i, sku: p?.sku, nome: p?.nome, custo_com_frete }
    }),
  }
}
