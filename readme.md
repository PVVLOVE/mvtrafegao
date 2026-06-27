# TrafegoMV — Controle de Estoque (HTML/CSS/JS)

Sistema simples para conveniência: **só HTML, CSS e JavaScript**. Funciona no celular, offline, sem instalar nada.

## O que faz

- **Produtos**: cadastro com foto, preço, categoria e estoque
- **Estoque**: entrada, saída e ajuste manual
- **Vendas**: registro manual (desconta estoque automaticamente)
- **Resumo do dia**: prestação de contas, com opção de imprimir ou salvar PDF

## Como usar

1. Abra o arquivo **`index.html`** no navegador do celular ou do PC (Chrome, Edge, Safari).
2. Para uso diário no celular: no menu do navegador, escolha **“Adicionar à tela inicial”**.

Os dados ficam salvos no próprio aparelho (`localStorage`). Faça backup exportando os dados pelo navegador se trocar de celular.

## Arquivos

| Arquivo        | Função              |
|----------------|---------------------|
| `index.html`   | Painel inicial      |
| `produtos.html`| Lista e cadastro    |
| `produto.html` | Detalhe e estoque   |
| `vender.html`  | Registrar vendas    |
| `resumo.html`  | Resumo do dia       |
| `css/style.css`| Visual              |
| `js/db.js`     | Dados (localStorage)|

## Dica

Se abrir direto pelo explorador de arquivos e algo não funcionar, use um servidor simples ou hospede numa pasta do seu site — alguns navegadores restringem `file://` em recursos locais.
