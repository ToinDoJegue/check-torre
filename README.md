# check-torre

Painel que mostra, na tela do cliente, se há site próximo com chamado aberto.

## Arquivos

- `painel.js`: painel flutuante, carregado por um favorito do navegador.

## Como funciona

1. O favorito carrega o `painel.js` pelo GitHub Pages.
2. O painel lê o endereço do cliente na tela, ou o texto selecionado.
3. A consulta vai para um Apps Script, que localiza o endereço, acha os sites próximos no mapa e confere os chamados na planilha.

## Segurança

Este repositório é público. Não suba aqui a URL do Apps Script, o token, o `Codigo.gs`, o KML nem dados da planilha ou de clientes.
A URL fica no favorito, e o token é digitado no painel e salvo no navegador.
