/* voz-mao-livre.js
   Escuta contínua. Só age depois da palavra "ok rádio".
   Comandos: "gravar" | "apaga conversa" + "sim" | "cancela"
   Uso: <script src="voz-mao-livre.js"></script>  →  window.VozRadio */
(function () {
  'use strict';

  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var ativo = false, pausado = false, rec = null;
  var modo = 'espera', timerModo = null;
  var TEMPO_OUVINDO = 6000;
  var onComando = function () {};
  var onStatus = function () {};

  function norm(t) {
    return String(t || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function voltarEspera() {
    clearTimeout(timerModo);
    modo = 'espera';
    onStatus('espera');
  }

  function armarTempo() {
    clearTimeout(timerModo);
    timerModo = setTimeout(voltarEspera, TEMPO_OUVINDO);
  }

  function emitir(tipo) {
    onComando(tipo);
    voltarEspera();
  }

  function tratar(falado) {
    var s = norm(falado);
    if (!s) return;

    if (modo === 'espera') {
      var m = s.match(/\b(ok|okay) radio\b/);
      if (!m) return;
      s = s.slice(m.index + m[0].length).trim();
      modo = 'ouvindo';
      onStatus('ouvindo');
      armarTempo();
      if (!s) return;
    }

    armarTempo();

    if (modo === 'confirmar') {
      if (/\b(sim|confirmo|pode)\b/.test(s)) emitir('apagar_confirmado');
      else if (/\b(nao|cancela|cancelar)\b/.test(s)) emitir('cancelar');
      return;
    }

    if (/\b(gravar|grava)\b/.test(s)) { emitir('gravar'); return; }
    if (/\b(cancelar|cancela)\b/.test(s)) { emitir('cancelar'); return; }
    if (/\b(apaga|apagar|limpa|limpar)\b.*\b(conversa|mensagens|chat)\b/.test(s)) {
      modo = 'confirmar';
      onStatus('confirmar');
      armarTempo();
    }
  }

  function criarRec() {
    var r = new SR();
    r.lang = 'pt-BR';
    r.continuous = true;
    r.interimResults = false;
    r.onresult = function (ev) {
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) tratar(ev.results[i][0].transcript);
      }
    };
    r.onerror = function (e) {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        ativo = false;
        onStatus('sem-permissao');
      }
    };
    r.onend = function () {
      if (rec === r) rec = null;
      if (ativo && !pausado) setTimeout(garantir, 300);
    };
    return r;
  }

  function garantir() {
    if (!ativo || pausado || rec) return;
    try {
      rec = criarRec();
      rec.start();
    } catch (e) {
      rec = null;
      setTimeout(garantir, 1000);
    }
  }

  function derrubar() {
    var r = rec;
    rec = null;
    if (r) { try { r.abort(); } catch (e) {} }
  }

  window.VozRadio = {
    suportado: !!SR,
    iniciar: function () {
      if (!SR) { onStatus('sem-suporte'); return false; }
      ativo = true;
      pausado = false;
      voltarEspera();
      garantir();
      return true;
    },
    parar: function () {
      ativo = false;
      derrubar();
      voltarEspera();
      onStatus('desligado');
    },
    pausar: function () {
      pausado = true;
      derrubar();
    },
    retomar: function () {
      pausado = false;
      if (ativo) setTimeout(garantir, 400);
    },
    aoComando: function (f) { onComando = f; },
    aoStatus: function (f) { onStatus = f; }
  };
})();
