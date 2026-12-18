# TechStore ERP — Demonstração

Esboço interativo de um sistema **ERP comercial** voltado para uma loja de **eletrônicos, informática e acessórios**, construído como aplicação **100% estática** (front-end em React + Vite + Tailwind CSS) para apresentação acadêmica.

**Acesso online (GitHub Pages):** https://brunojlperesic.github.io/erp-demo/

> **Login pré-preenchido na tela inicial:** `demo@techstore.com` / `demo123` (basta clicar em **Entrar**).

## Como funciona

Não há servidor nem banco de dados externo: o cliente de API ([`src/api.js`](src/api.js)) redireciona as requisições para um backend simulado em memória ([`src/mock.js`](src/mock.js)), persistindo alterações no `localStorage` do navegador.  
Na barra lateral há um botão **Resetar dados** para restaurar o estado inicial da demonstração a qualquer momento.

## Módulos demonstrados

- **Painel:** faturamento, margem do mês, saldo de caixa, valor em estoque, alertas de estoque mínimo/negativo e contas a vencer.
- **Produtos, Kits e Packs:** catálogo de eletrônicos, kits montados e packs promocionais (disponibilidade calculada pelos componentes).
- **Movimentações e Compras:** extrato de entradas/saídas, sugestão de compra por estoque mínimo, reservas de orçamentos e recebimento de pedidos com atualização de custo.
- **Orçamentos, Vendas e Clientes:** criação de orçamentos com análise de margem, conversão em venda com baixa automática de estoque, devoluções e ranking de clientes (Bronze/Prata/Ouro).
- **Precificação:** calculadora de margem (comissão do canal, NF, embalagem, custo operacional e frete) e simulador reverso por meta de lucro.
- **Fluxo de Caixa:** resumo do período, gráfico de entradas/saídas diárias e contas a pagar/receber.

## Rodar localmente

```bash
npm install
npm run dev
```

Para gerar o build de produção:

```bash
npm run build
```
