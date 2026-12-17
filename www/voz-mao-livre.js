/* voz-mao-livre.js
   Escuta contínua. Só age depois da palavra "ok rádio".
   Comandos: "gravar" | "apaga conversa" + "sim" | "cancela"
   Usa o plugin nativo do Capacitor (pede permissão e funciona no APK).
   Se o plugin não existir, tenta o reconhecimento do navegador. */
(function () {
  'use strict';

  var CAP = window.Capacitor;
  var PLUGIN = CAP && CAP.Plugins && CAP.Plugins.SpeechRecognition;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  var ativo = false, pausado = false, reiniciando = false, usaNativo = false;
  var modo = 'espera', timerModo = null;
  var TEMPO_OUVINDO = 6000;
  var onComando = function () {};
  var onStatus = function () {};
  var rec = null, ouvintesOk = false;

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

  /* ---------- plugin nativo (Capacitor) ---------- */

  function nativoLigarOuvintes() {
    if (ouvintesOk) return;
    ouvintesOk = true;
    PLUGIN.addListener('partialResults', function (d) {
      if (d && d.matches && d.matches.length) tratar(d.matches[0]);
    });
    PLUGIN.addListener('listeningState', function (d) {
      if (d && d.status === 'stopped' && ativo && !pausado) {
        setTimeout(nativoIniciar, 300);
      }
    });
  }

  function nativoIniciar() {
    if (!ativo || pausado || reiniciando) return;
    reiniciando = true;
    PLUGIN.start({ language: 'pt-BR', maxResults: 3, partialResults: true, popup: false })
      .catch(function (e) {
        var msg = String((e && e.message) || e);
        if (/permission|permiss/i.test(msg)) {
          ativo = false;
          onStatus('sem-permissao');
        } else {
          setTimeout(nativoIniciar, 1000);
        }
      })
      .then(function () { reiniciando = false; }, function () { reiniciando = false; });
  }

  function nativoParar() {
    try { PLUGIN.stop(); } catch (e) {}
  }

  function nativoPedirPermissao() {
    return PLUGIN.requestPermissions().then(function (r) {
      var ok = !!r && (r.speechRecognition === 'granted' || r.permissions === 'granted');
      if (!ok) onStatus('sem-permissao');
      return ok;
    }).catch(function () {
      onStatus('sem-permissao');
      return false;
    });
  }

  /* ---------- navegador (fallback) ---------- */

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
      if (ativo && !pausado) setTimeout(webGarantir, 300);
    };
    return r;
  }

  function webGarantir() {
    if (!ativo || pausado || rec) return;
    try {
      rec = criarRec();
      rec.start();
    } catch (e) {
      rec = null;
      setTimeout(webGarantir, 1000);
    }
  }

  function webDerrubar() {
    var r = rec;
    rec = null;
    if (r) { try { r.abort(); } catch (e) {} }
  }

  /* ---------- API pública ---------- */

  window.VozRadio = {
    suportado: !!PLUGIN || !!SR,

    iniciar: function () {
      if (!PLUGIN && !SR) { onStatus('sem-suporte'); return false; }
      ativo = true;
      pausado = false;
      voltarEspera();
      if (PLUGIN) {
        usaNativo = true;
        nativoPedirPermissao().then(function (ok) {
          if (!ok || !ativo) return;
          nativoLigarOuvintes();
          nativoIniciar();
        });
      } else {
        usaNativo = false;
        webGarantir();
      }
      return true;
    },

    parar: function () {
      ativo = false;
      if (usaNativo) nativoParar(); else webDerrubar();
      voltarEspera();
      onStatus('desligado');
    },

    pausar: function () {
      pausado = true;
      if (usaNativo) nativoParar(); else webDerrubar();
    },

    retomar: function () {
      pausado = false;
      if (!ativo) return;
      if (usaNativo) setTimeout(nativoIniciar, 400);
      else setTimeout(webGarantir, 400);
    },

    aoComando: function (f) { onComando = f; },
    aoStatus: function (f) { onStatus = f; }
  };
})();
