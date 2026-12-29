(function () {
  // ===== CONFIGURAÇÃO =====
  var API_URL = window.ATENDIMENTO_URL || ''; // vem do favorito, para não ficar pública no GitHub
  // ========================

  if (API_URL.indexOf('https://script.google.com/') !== 0) {
    alert('Cole a URL do Apps Script (termina em /exec) no bookmarklet.');
    return;
  }

  // Token do arquivo: vale até fechar a aba (sessionStorage). Token digitado: fica salvo neste navegador
  var CHAVE = 'painel-atendimento-token';
  var TOKEN = '';
  try { TOKEN = sessionStorage.getItem(CHAVE) || localStorage.getItem(CHAVE) || ''; } catch (e) { /* armazenamento bloqueado */ }

  // Texto selecionado na página ou dentro de um campo
  function selecao() {
    var a = document.activeElement;
    try {
      if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.type !== 'password' && a.selectionEnd > a.selectionStart) {
        return a.value.slice(a.selectionStart, a.selectionEnd);
      }
    } catch (e) { /* alguns tipos de campo não permitem ler a seleção */ }
    return String(window.getSelection() || '');
  }
  // Endereço do cliente na tela, inclusive em quadros internos do mesmo site
  function enderecoDaTela() {
    var docs = [document];
    Array.prototype.forEach.call(document.querySelectorAll('iframe'), function (f) {
      try { if (f.contentDocument) docs.push(f.contentDocument); } catch (e) { /* quadro de outro site */ }
    });
    function visivel(e) { return e.getClientRects().length && e.textContent.trim(); }
    for (var i = 0; i < docs.length; i++) {
      var seletores = ['.address-section .address', 'span.address'];
      for (var j = 0; j < seletores.length; j++) {
        var achado = Array.prototype.filter.call(docs[i].querySelectorAll(seletores[j]), visivel)[0];
        if (achado) return limpar(achado.textContent);
      }
      // Plano B: o texto logo depois de um rótulo "Endereço"
      var rotulos = docs[i].querySelectorAll('span,label,strong,b,p,dt,th,td,div');
      for (var k = 0; k < rotulos.length; k++) {
        var r = rotulos[k];
        if (r.children.length || !/^endere[çc]o( do cliente)?\s*:?$/i.test(r.textContent.trim())) continue;
        var prox = r.nextElementSibling;
        if (prox && visivel(prox)) return limpar(prox.value || prox.textContent);
      }
    }
    return '';
  }
  function limpar(s) { return String(s).replace(/\s+/g, ' ').trim().slice(0, 200); }
  // Se houver texto selecionado, ele tem prioridade sobre o endereço da tela
  var termo = limpar(selecao()) || enderecoDaTela();

  var ID = 'painel-atendimento';
  var antigo = document.getElementById(ID);
  if (antigo) antigo.remove();

  function el(tag, css, texto) {
    var e = document.createElement(tag);
    e.style.cssText = css || '';
    if (texto != null) e.textContent = texto; // textContent: nada vindo da planilha vira HTML
    return e;
  }

  // Shadow DOM isola o painel do CSS do sistema de atendimento
  var host = el('div', 'all:initial;position:fixed;top:16px;right:16px;z-index:2147483647;');
  host.id = ID;
  var raiz = host.attachShadow({ mode: 'open' });
  var painel = el('div', 'width:380px;max-width:92vw;max-height:88vh;display:flex;flex-direction:column;background:#fff;' +
    'color:#1f2937;border-radius:12px;overflow:hidden;box-shadow:0 12px 36px rgba(0,0,0,.3);font:14px/1.45 system-ui,sans-serif;');
  var topo = el('div', 'display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:#c2410c;color:#fff;font-weight:600;', 'Atendimento');
  var fechar = el('button', 'background:none;border:0;color:#fff;font-size:22px;line-height:1;cursor:pointer;', '×');
  fechar.setAttribute('aria-label', 'Fechar');
  fechar.onclick = function () { host.remove(); };
  var botoes = el('div', 'display:flex;align-items:center;gap:12px;');
  var trocar = el('button', 'display:flex;align-items:center;gap:6px;background:#fff;border:0;border-radius:6px;padding:3px 8px;color:#1f2937;font:inherit;font-size:12px;cursor:pointer;');
  var bolinha = el('span', 'width:10px;height:10px;border-radius:50%;');
  var rotulo = el('span');
  trocar.appendChild(bolinha);
  trocar.appendChild(rotulo);
  function estadoToken(estado) {
    var e = {
      pendente: ['#9ca3af', 'Token', 'Token ainda não verificado. Clique para trocar'],
      ok: ['#16a34a', 'Token ok', 'Token aceito pelo Apps Script. Clique para trocar'],
      invalido: ['#dc2626', 'Token inválido', 'Token recusado ou não informado. Clique para informar'],
      semProtecao: ['#f59e0b', 'Sem proteção', 'O Apps Script não exige token. Crie a propriedade TOKEN no projeto']
    }[estado];
    bolinha.style.background = e[0];
    rotulo.textContent = e[1];
    trocar.title = e[2];
  }
  estadoToken('pendente');
  trocar.onclick = function () { pedirToken('Selecione o arquivo do token:'); };
  botoes.appendChild(trocar);
  botoes.appendChild(fechar);
  topo.appendChild(botoes);

  var busca = el('form', 'display:flex;gap:6px;padding:10px 14px;border-bottom:1px solid #e5e7eb;');
  var campo = el('input', 'flex:1;min-width:0;padding:7px 9px;border:1px solid #9ca3af;border-radius:7px;font:inherit;color:#1f2937;background:#fff;');
  campo.placeholder = 'Chamado, site, cidade, endereço, CEP…';
  campo.value = termo;
  var ir = el('button', 'padding:7px 12px;border:0;border-radius:7px;background:#c2410c;color:#fff;font:inherit;font-weight:600;cursor:pointer;', 'Buscar');
  busca.appendChild(campo);
  busca.appendChild(ir);
  var auto = el('button', 'margin:10px 14px 0;padding:8px;border:1px solid #c2410c;border-radius:7px;background:#fff;color:#c2410c;font:inherit;font-weight:600;cursor:pointer;', 'Pegar endereço do cliente');
  auto.onclick = function () {
    var e = enderecoDaTela();
    if (e) { campo.value = e; buscar(); return; }
    pedido++; // descarta busca em andamento
    falhou('Endereço do cliente', 'Não achei o endereço nesta tela.',
      'Abra os dados do cliente e tente de novo, ou digite o endereço no campo acima.');
  };
  busca.onsubmit = function (e) { e.preventDefault(); buscar(); };
  // Impede que atalhos de teclado do sistema disparem enquanto se digita
  ['keydown', 'keypress', 'keyup'].forEach(function (t) {
    host.addEventListener(t, function (e) { e.stopPropagation(); });
  });

  var corpo = el('div', 'padding:4px 14px 14px;overflow:auto;');
  painel.appendChild(topo);
  painel.appendChild(auto);
  painel.appendChild(busca);
  var dataPlanilha = el('div', 'display:none;padding:6px 14px;background:#f3f4f6;color:#374151;font-size:12px;');
  painel.appendChild(dataPlanilha);
  painel.appendChild(corpo);
  raiz.appendChild(painel);
  document.body.appendChild(host);

  function add(css, texto, pai) {
    var e = el('div', css, texto);
    (pai || corpo).appendChild(e);
    return e;
  }
  function titulo(t) { add('margin:12px 0 4px;font-weight:700;color:#9a3412;', t); }
  function link(texto, href) {
    var a = el('a', 'color:#1d4ed8;', texto);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    corpo.appendChild(a);
  }
  function maps(l) { return 'https://www.google.com/maps?q=' + l.lat + ',' + l.lng; }

  function resumo(d) {
    var l = [];
    d.chamados.forEach(function (c) {
      l.push('Chamado: ' + c.chamado, 'Site: ' + c.site + ' | Cidade: ' + c.cidade, 'Ocorrência: ' + c.ocorrencia,
        'Estágio: ' + c.estagio + ' | Status: ' + c.status, 'Endereço: ' + c.endereco, '');
    });
    if (!d.chamados.length) l.push('Consulta: ' + d.consulta);
    if (d.mapa) l.push('Situação: ' + d.mapa.situacao.texto);
    if (d.local) l.push('Local: ' + d.local.descricao + ' (' + d.local.origem + ')', maps(d.local));
    if (d.mapa) {
      d.mapa.areas.forEach(function (a) { l.push('Área: ' + a.nome); });
      d.mapa.proximos.slice(0, 3).forEach(function (p) { 
        l.push('Próximo: ' + p.nome + ' (' + p.km + ' km)');
        p.chamados.forEach(function (c) { l.push('  Chamado ' + c.chamado + ': ' + c.ocorrencia + ' | ' + c.estagio + ' | ' + c.status); });
      });
    }
    return l.join('\n');
  }

  function copiar(texto, botao) {
    function pronto(ok) { botao.textContent = ok ? 'Copiado ✓' : 'Não foi possível copiar'; }
    function antigoJeito() {
      var t = el('textarea', 'position:fixed;opacity:0;');
      t.value = texto;
      document.body.appendChild(t);
      t.select();
      var ok = document.execCommand('copy');
      t.remove();
      pronto(ok);
    }
    if (navigator.clipboard) navigator.clipboard.writeText(texto).then(function () { pronto(true); }, antigoJeito);
    else antigoJeito();
  }

  function usarToken(token, doArquivo) {
    TOKEN = token;
    estadoToken('pendente');
    var salvo = true;
    try {
      sessionStorage.removeItem(CHAVE);
      localStorage.removeItem(CHAVE);
      if (TOKEN) (doArquivo ? sessionStorage : localStorage).setItem(CHAVE, TOKEN);
    } catch (err) { salvo = false; }
    if (campo.value.trim()) { buscar(); return; }
    corpo.textContent = '';
    add('margin-top:10px;', !TOKEN ? 'Token apagado.' : salvo ? 'Token carregado. Faça sua busca.' : 'Token válido só até fechar o painel.');
    campo.focus();
    verificarToken();
  }

  // Arquivo criado em gerar-token.html: AES-GCM com chave derivada da senha (PBKDF2)
  function lerArquivo(texto) {
    var a = JSON.parse(texto);
    if (a.tipo !== 'check-torre-token' || a.v !== 1 || !(a.iter >= 1 && a.iter <= 2000000)) throw new Error('formato');
    return a;
  }
  function bytes(b64) { return Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); }); }
  function decifrar(a, senha) {
    var sub = window.crypto.subtle;
    return sub.importKey('raw', new TextEncoder().encode('check-torre:' + senha), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return sub.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(a.salt), iterations: a.iter },
        base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    }).then(function (chave) {
      return sub.decrypt({ name: 'AES-GCM', iv: bytes(a.iv) }, chave, bytes(a.dados));
    }).then(function (b) { return new TextDecoder().decode(b); });
  }

  function formSenha(rotulo, botao, aoEnviar, pai) {
    var f = el('form', 'display:flex;gap:6px;');
    var t = el('input', campo.style.cssText);
    t.type = 'password';
    t.autocomplete = 'off';
    t.placeholder = rotulo;
    f.appendChild(t);
    f.appendChild(el('button', ir.style.cssText, botao));
    f.onsubmit = function (e) { e.preventDefault(); aoEnviar(t.value); };
    pai.appendChild(f);
    return t;
  }

  function pedirToken(mensagem) {
    pedido++; // descarta busca em andamento
    corpo.textContent = '';
    add('margin:10px 0 6px;', mensagem);

    var arquivo = el('input', 'display:none;');
    arquivo.type = 'file';
    arquivo.accept = '.txt';
    var escolher = el('button', 'width:100%;padding:9px;border:0;border-radius:7px;background:#c2410c;color:#fff;font:inherit;font-weight:600;cursor:pointer;', 'Selecionar arquivo do token');
    escolher.onclick = function () { arquivo.click(); };
    corpo.appendChild(arquivo);
    corpo.appendChild(escolher);
    var area = add('margin-top:8px;');
    function aviso(t) { area.textContent = ''; add('color:#b91c1c;', t, area); }

    arquivo.onchange = function () {
      var arq = arquivo.files[0];
      arquivo.value = ''; // permite escolher o mesmo arquivo de novo
      if (!arq) return;
      if (!window.crypto || !window.crypto.subtle) { aviso('Este site não usa HTTPS, e o navegador não permite abrir o arquivo aqui. Digite o token.'); return; }
      if (arq.size > 10000) { aviso('Este não é um arquivo de token.'); return; }
      var leitor = new FileReader();
      leitor.onerror = function () { aviso('Não foi possível ler o arquivo.'); };
      leitor.onload = function () {
        var a;
        try { a = lerArquivo(leitor.result); } catch (e) { aviso('Este não é um arquivo de token válido.'); return; }
        function abrir(senha) {
          decifrar(a, senha).then(function (t) { usarToken(t, true); }, function () {
            aviso(a.senha ? 'Senha incorreta ou arquivo danificado.' : 'Arquivo danificado.');
            if (a.senha) pedirSenha();
          });
        }
        function pedirSenha() { formSenha('Senha do arquivo', 'Abrir', abrir, area).focus(); }
        area.textContent = '';
        if (a.senha) pedirSenha(); else abrir('');
      };
      leitor.readAsText(arq);
    };

    var manual = el('details', 'margin-top:12px;font-size:13px;');
    manual.appendChild(el('summary', 'cursor:pointer;', 'Digitar ou apagar o token'));
    formSenha('Token', 'Salvar', function (v) { usarToken(v.trim(), false); }, manual).style.marginTop = '6px';
    add('margin-top:6px;color:#4b5563;', 'O token digitado fica salvo neste navegador. Para apagar, salve em branco.', manual);
    corpo.appendChild(manual);
  }

  function mostrar(d) {
    corpo.textContent = '';

    if (d.mapa) {
      var cores = { alerta: '#fee2e2;color:#991b1b;', atencao: '#fef3c7;color:#92400e;', ok: '#dcfce7;color:#166534;' };
      add('margin-top:12px;padding:10px 12px;border-radius:8px;font-weight:700;background:' + cores[d.mapa.situacao.nivel], d.mapa.situacao.texto);
    }
    var b = el('button', 'margin-top:12px;width:100%;padding:9px;border:0;border-radius:8px;background:#1f2937;color:#fff;font:inherit;font-weight:600;cursor:pointer;', 'Copiar resumo');
    b.onclick = function () { copiar(resumo(d), b); };
    corpo.appendChild(b);

    function cartao(c) {
      var cx = add('margin:6px 0;padding:8px 10px;border:1px solid #e5e7eb;border-radius:8px;');
      var t = add('display:flex;justify-content:space-between;gap:8px;font-weight:600;', c.chamado + ' · ' + c.site, cx);
      if (c.status) t.appendChild(el('span', 'padding:0 8px;border-radius:99px;background:#ffedd5;color:#9a3412;font-size:12px;', c.status));
      add('', c.ocorrencia, cx);
      add('color:#4b5563;', 'Estágio: ' + c.estagio, cx);
      add('color:#4b5563;', c.endereco + (c.cidade ? ' · ' + c.cidade : ''), cx);
    }
    // Em busca por endereço, o que interessa são os chamados dos sites próximos
    if (d.chamados.length || !d.mapa) {
      titulo('Chamados (' + d.totalChamados + ')');
      if (!d.chamados.length) add('', 'Nenhum chamado encontrado.');
      d.chamados.forEach(cartao);
    }
    if (d.totalChamados > d.chamados.length) add('color:#4b5563;', 'Mostrando os primeiros ' + d.chamados.length + '.');

    if (d.local) {
      titulo('Localização');
      add('', d.local.descricao + ' (' + d.local.origem + ')');
      link('Abrir no Google Maps', maps(d.local));
    }
    if (d.mapa) {
      if (d.mapa.temAreas) {
        titulo('Áreas do mapa');
        if (!d.mapa.areas.length) add('', 'Fora das áreas do mapa.');
        d.mapa.areas.forEach(function (a) { add('', a.nome + (a.camada ? ' (' + a.camada + ')' : '')); });
      }
      if (d.mapa.proximos.length) titulo('Pinos mais próximos');
      d.mapa.proximos.forEach(function (p) {
        add('padding:3px 0;' + (p.noRaio ? 'font-weight:600;' : ''), p.nome + (p.camada ? ' [' + p.camada + ']' : '') + ': ' + p.km + ' km');
        p.chamados.forEach(cartao);
      });
      if (d.mapa.semPino.length) titulo('Na cidade, sem pino no mapa');
      d.mapa.semPino.forEach(cartao);
    }
    d.avisos.forEach(function (a) { add('margin-top:8px;color:#92400e;', a); });
  }

  // Plano B: o servidor devolve a página pronta dentro de um iframe
  function alternativa(q) {
    corpo.textContent = '';
    add('margin-top:10px;color:#92400e;', 'Parou em: Conexão. O navegador bloqueou o acesso direto ou está sem internet. Tentando o modo alternativo:');
    var nome = 'atendimento' + Date.now();
    var quadro = el('iframe', 'width:100%;height:380px;border:0;');
    quadro.name = nome;
    corpo.appendChild(quadro);
    var f = el('form', 'display:none;');
    f.method = 'POST';
    f.action = API_URL;
    f.target = nome;
    var i = el('input');
    i.type = 'hidden';
    i.name = 'payload';
    i.value = JSON.stringify({ token: TOKEN, q: q, formato: 'html' });
    f.appendChild(i);
    // Formulário e iframe precisam estar no mesmo lugar para o target funcionar em todos os navegadores
    corpo.appendChild(f);
    f.submit();
    // Plano C: nova aba não depende da CSP da página
    link('Ficou em branco? Abrir em nova aba', API_URL + '?formato=html&q=' + encodeURIComponent(q) + '&token=' + encodeURIComponent(TOKEN));
  }

  // Mostra até onde a consulta chegou. Abre sozinho quando algo falhou
  function mostrarEtapas(etapas, aberto) {
    var marcas = { ok: ['✓', '#166534'], erro: ['✗', '#b91c1c'], info: ['•', '#4b5563'], pulada: ['–', '#6b7280'] };
    var cx = el('details', 'margin-top:14px;padding-top:8px;border-top:1px solid #e5e7eb;font-size:13px;');
    cx.open = aberto;
    cx.appendChild(el('summary', 'cursor:pointer;font-weight:600;', 'Etapas da consulta'));
    etapas.forEach(function (e) {
      var m = marcas[e.nivel];
      add('padding:2px 0;color:' + m[1] + ';', m[0] + ' ' + e.nome + ': ' + e.detalhe, cx);
    });
    corpo.appendChild(cx);
  }

  function falhou(etapa, motivo, dica, etapas) {
    corpo.textContent = '';
    var cx = add('margin-top:12px;padding:10px 12px;border-radius:8px;background:#fee2e2;color:#991b1b;');
    add('font-weight:700;', 'Parou em: ' + etapa, cx);
    add('', motivo, cx);
    if (dica) add('margin-top:6px;', dica, cx);
    if (etapas && etapas.length) mostrarEtapas(etapas, true);
  }

  // Só fica verde quando o servidor exige token e aceitou o que foi enviado
  function lerEstadoToken(d) {
    estadoToken(d.erro === 'Token inválido' ? 'invalido' :
      d.protegido === true ? 'ok' : d.protegido === false ? 'semProtecao' : 'pendente');
  }

  function enviar(q) {
    return fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // evita o preflight de CORS
      body: JSON.stringify({ token: TOKEN, q: q })
    });
  }

  // Consulta vazia: confere o token sem pesquisar nada
  function verificarToken() {
    var usado = TOKEN;
    var n = pedido;
    enviar('').then(function (r) { return r.json(); }).then(function (d) {
      if (n !== pedido || usado !== TOKEN) return; // já houve outra busca ou troca de token
      lerEstadoToken(d);
      if (d.erro === 'Token inválido') receber(d);
    }).catch(function () { /* a próxima busca mostra o erro de conexão */ });
  }

  function quando(iso) {
    var d = new Date(iso);
    var min = Math.max(0, Math.round((Date.now() - d) / 60000));
    var ha = min < 1 ? 'agora' : min < 60 ? 'há ' + min + ' min' : min < 1440 ? 'há ' + Math.floor(min / 60) + ' h' : 'há ' + Math.floor(min / 1440) + ' d';
    return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' (' + ha + ')';
  }

  function mostrarData(a) {
    dataPlanilha.textContent = '';
    dataPlanilha.style.display = a ? 'block' : 'none';
    if (!a) return;
    if (a.origem) add('', 'Planilha de origem editada: ' + quando(a.origem), dataPlanilha);
    if (a.mudanca) add('', 'Mudança percebida aqui: ' + quando(a.mudanca), dataPlanilha);
    if (!a.origem && !a.mudanca) add('', 'Última atualização: ainda sem registro', dataPlanilha);
  }

  function receber(d) {
    mostrarData(d.atualizacao);
    lerEstadoToken(d);
    if (d.erro === 'Token inválido') {
      pedirToken(TOKEN ? 'Token recusado. Selecione o arquivo de novo:' : 'Selecione o arquivo do token:');
      return;
    }
    if (!d.etapas) {
      falhou('Versão do Apps Script', 'O código implantado é antigo.',
        'Cole o novo Codigo.gs e use Implantar > Gerenciar implantações > lápis > Nova versão.');
      return;
    }
    var etapas = [{ nome: 'Conexão', nivel: 'ok', detalhe: 'o Apps Script respondeu' }].concat(d.etapas);
    var erro = d.etapas.filter(function (e) { return e.nivel === 'erro'; })[0];
    if (!d.ok || (erro && !d.chamados.length && !d.mapa)) {
      falhou(erro ? erro.nome : 'Consulta', erro ? erro.detalhe : d.erro,
        erro && erro.nome === 'Localização' ? 'Corrija o endereço no campo acima e busque de novo. Tente só rua, cidade e estado.' : '', etapas);
      return;
    }
    mostrar(d);
    mostrarEtapas(etapas, !!erro);
  }

  var pedido = 0;
  function buscar() {
    var q = campo.value.trim();
    if (!q) { falhou('Termo da busca', 'O campo está vazio.', 'Digite algo ou use o botão "Pegar endereço do cliente".'); campo.focus(); return; }
    var n = ++pedido; // ignora respostas de buscas antigas
    corpo.textContent = '';
    add('margin-top:10px;', 'Buscando…');
    var limite = setTimeout(function () {
      if (n !== pedido) return;
      pedido++;
      falhou('Conexão', 'O Apps Script não respondeu em 60 segundos.', 'Tente de novo. Se repetir, veja a aba Execuções no Apps Script.');
    }, 60000);
    function fim(acao) {
      clearTimeout(limite);
      if (n !== pedido) return;
      try { acao(); } catch (e) { falhou('Exibição do resultado', e.message); }
    }
    enviar(q).then(function (r) {
      return r.text().then(function (texto) {
        fim(function () {
          var d;
          try { d = JSON.parse(texto); } catch (e) {
            falhou('Resposta do Apps Script', 'Veio uma página em vez de dados (HTTP ' + r.status + ').',
              'Confira se a implantação está como "Executar como: Eu" e "Qualquer pessoa".');
            return;
          }
          receber(d);
        });
      });
    }).catch(function () { fim(function () { alternativa(q); }); });
  }

  if (termo) buscar();
  else {
    add('margin-top:10px;', 'Não achei o endereço do cliente nesta tela. Digite no campo acima ou abra o cliente e use o botão.');
    campo.focus();
    verificarToken();
  }
})();
