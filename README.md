# check-torre

Bookmarklet que verifica se um cliente está dentro do raio de uma torre inoperante.

## Arquivos

- `bookmarklet.js`: código do bookmarklet, já com o prefixo `javascript:`.

## Como instalar

1. Crie um favorito no navegador.
2. Edite a URL do favorito e cole o conteúdo de `bookmarklet.js`.

## Como usar

1. Abra a tela do cliente e clique no favorito. O endereço é preenchido automaticamente.
2. Cole o texto do KML exportado do mapa de torres.
3. Cole as linhas da planilha de torres inoperantes, com o cabeçalho.
4. Clique em **Verificar**. Use **Copiar resposta** para repassar o resultado.

## Observações

- Nenhum dado de torre, cliente ou endereço fica no código. Tudo é colado na hora, no navegador.
- O endereço é convertido em coordenadas pelo Nominatim (OpenStreetMap). Confirme com a área responsável se esse envio é permitido. Se a tela já tiver latitude e longitude, informe-as no campo e não há chamada externa.
- O cruzamento é feito pelo nome da torre no KML e pelo ID na planilha. Os formatos precisam ser iguais.
