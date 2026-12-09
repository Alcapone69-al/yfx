# Nacala Comercial · Sistema de gestão

Sistema de gestão para uma mercearia única em Nacala-Porto: balcão de venda, stock, compras, clientes, faturas e contabilidade.
Foi feito a partir do Armazém ERP (Armazém Boa Vista) e adaptado à identidade visual da Nacala Comercial.

Funciona no navegador, no computador e no telemóvel, sem instalação e sem passo de compilação.

## Entrar (demonstração)

| Utilizador | Perfil | PIN |
|---|---|---|
| Momade Assane | Administrador | 1234 |
| Celeste Namashulua | Caixa | 1111 |
| Ibraimo Saide | Stock | 2222 |
| Rosa Mutemba | Financeiro | 3333 |

Os nomes, PINs, produtos, preços e clientes são de exemplo e mudam-se dentro do sistema (Definições, Produtos, Clientes).

## Módulos

- **Painel**: vendas do dia e do mês, fluxo de caixa de 30 dias, contas a receber e a pagar, alertas de stock e validade, vendas por categoria.
- **Balcão**: pesquisa ou leitura de código de barras, venda à unidade ou à embalagem (fardo, caixa, saco), desconto, troco, M-Pesa, e-Mola, POS, transferência e crédito com limite por cliente. Emite talão de 80 mm ou fatura A4.
- **Produtos e stock**: custo, preço, margem, stock mínimo, validade, acertos (contagem, quebra, fora do prazo, devolução) e histórico de movimentos.
- **Compras**: encomendas (rascunho, por receber, recebida), sugestão automática de reposição, receção com validade do lote e custo médio, pagamentos e fichas de fornecedores.
- **Clientes**: limite de crédito, extrato de conta, recebimentos com recibo. Os pagamentos abatem as faturas mais antigas primeiro.
- **Faturas e recibos**: consulta, reimpressão, anulação com motivo (só administrador) e exportação CSV.
- **Contabilidade**: demonstração de resultados por mês, caixa por forma de pagamento, despesas e contas a receber e a pagar.
- **Relatórios**: vendas por dia, categoria, forma de pagamento e operador, produtos mais vendidos, inventário para imprimir.
- **Definições**: dados da empresa nos documentos, IVA, utilizadores e cópia de segurança.

## Estrutura

```
index.html                 página única
manifest.webmanifest       instalar no telemóvel como aplicação
assets/
  brand/                   logótipo em vetor (SVG) e PNG 4096 px, ícones
  css/app.css              estilos e identidade visual
  fonts/                   Montserrat (títulos) e Inter (texto), servidas localmente
  js/
    app.js                 entrada, menu e navegação
    store.js               dados, permissões e regras de negócio
    seed.js                dados de demonstração
    ui.js                  janelas, avisos, gráfico e documentos para imprimir
    util.js                formatação (MT, datas) e ícones
    views/                 uma página por módulo
tools/                     scripts que geraram o logótipo vetorial
```

## Identidade visual

| Cor | HEX | Uso |
|---|---|---|
| Vermelho | `#C91D2C` | Destaque, botões principais, menu ativo |
| Preto | `#171717` | Menu lateral, texto, cabeçalho das tabelas impressas |
| Verde | `#25CE6B` | Valores positivos e operações concluídas |
| Cinza claro | `#F4F5F7` | Fundo |

O logótipo foi redesenhado em vetor a partir da imagem original (`tools/build_logo.py`), por isso fica nítido em qualquer tamanho, no ecrã e na impressão.
Variantes em `assets/brand/`: `nacala-logo.svg`, `nacala-logo-negativo.svg` (fundo escuro), `nacala-simbolo.svg`, `nacala-simbolo-negativo.svg` e as versões PNG de 4096 px.

## Onde ficam os dados

Nesta versão os dados ficam guardados no navegador de quem usa (localStorage). Serve para demonstração e para um único posto de venda.
Para vários computadores ou funcionários a usarem ao mesmo tempo é preciso ligar o `store.js` a uma base de dados online; as regras de negócio já estão todas nesse ficheiro.

Desenvolvido pela YFX.
