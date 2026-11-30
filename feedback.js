/* Pico Feedback: botão discreto para avisar bugs ou sugerir melhorias.
   Uso: <script src="feedback.js" data-app="nome-do-app" defer></script>
   Opcional: data-pos="left|right" (padrão right), data-accent="#hex". */
(function () {
  if (window.__picoFeedback) return;
  window.__picoFeedback = true;
  var S = document.currentScript || {};
  var ds = S.dataset || {};
  var APP = (ds.app || location.hostname.split('.')[0] || 'app').slice(0, 40);
  var URL_ = 'https://xhncsuemwfybihpxzvfj.supabase.co/rest/v1/reports';
  var KEY = 'sb_publishable_MJ29j25WCA42QkQedXvJew_2yrxz-2I';
  var left = ds.pos === 'left';
  var accent = ds.accent || '#ffd84a';

  function ready(fn) {
    if (document.body) fn(); else document.addEventListener('DOMContentLoaded', fn);
  }

  ready(function () {
    var host = document.createElement('div');
    host.setAttribute('data-feedback', '');
    host.style.cssText = 'position:fixed;bottom:0;' + (left ? 'left' : 'right') + ':0;z-index:2147483000;';
    document.body.appendChild(host);
    var root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>' +
      ':host{all:initial}' +
      '*{box-sizing:border-box;font-family:"Atkinson Hyperlegible",system-ui,-apple-system,"Segoe UI",sans-serif}' +
      '.fab{margin:10px;padding:8px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.28);background:rgba(20,20,28,.82);color:#fff;font-size:13px;line-height:1;cursor:pointer;opacity:.62;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}' +
      '.fab:hover,.fab:focus-visible{opacity:1;outline:2px solid ' + accent + ';outline-offset:2px}' +
      '.ov{position:fixed;inset:0;background:rgba(0,0,0,.6);display:none;align-items:center;justify-content:center;padding:16px}' +
      '.ov.on{display:flex}' +
      '.box{width:100%;max-width:420px;background:#1b1b26;color:#f2f2f7;border:2px solid ' + accent + ';border-radius:12px;padding:16px;box-shadow:0 12px 40px rgba(0,0,0,.5)}' +
      'h2{margin:0 0 4px;font-size:18px}p{margin:0 0 12px;font-size:13px;opacity:.8}' +
      '.tabs{display:flex;gap:8px;margin-bottom:10px}' +
      '.tabs button{flex:1;padding:10px;border-radius:8px;border:1px solid #555;background:#26263a;color:#fff;font-size:14px;cursor:pointer}' +
      '.tabs button[aria-pressed=true]{background:' + accent + ';color:#111;border-color:' + accent + ';font-weight:700}' +
      'textarea,input{width:100%;padding:10px;border-radius:8px;border:1px solid #555;background:#0f0f18;color:#fff;font-size:15px;margin-bottom:10px}' +
      'textarea{min-height:110px;resize:vertical}' +
      'textarea:focus,input:focus{outline:2px solid ' + accent + '}' +
      '.row{display:flex;gap:8px;justify-content:flex-end;align-items:center}' +
      '.msg{flex:1;font-size:13px;min-height:1em}' +
      '.go,.x{padding:10px 16px;border-radius:8px;border:0;font-size:14px;cursor:pointer}' +
      '.go{background:' + accent + ';color:#111;font-weight:700}.go:disabled{opacity:.5}' +
      '.x{background:#33334a;color:#fff}' +
      '.hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}' +
      '</style>' +
      '<button class="fab" type="button" aria-haspopup="dialog">Bug ou ideia?</button>' +
      '<div class="ov" role="dialog" aria-modal="true" aria-labelledby="ft"><div class="box">' +
      '<h2 id="ft">Avisar bug ou sugerir</h2><p>Conta o que aconteceu ou o que podia melhorar. É rápido.</p>' +
      '<div class="tabs"><button type="button" data-k="bug" aria-pressed="true">Achei um bug</button>' +
      '<button type="button" data-k="sugestao" aria-pressed="false">Tenho uma ideia</button></div>' +
      '<textarea maxlength="2000" placeholder="Descreva aqui" aria-label="Mensagem"></textarea>' +
      '<input class="hp" tabindex="-1" autocomplete="off" aria-hidden="true" name="site">' +
      '<input class="ct" maxlength="200" placeholder="Seu contato (opcional, se quiser resposta)" aria-label="Contato opcional">' +
      '<div class="row"><span class="msg" role="status"></span><button class="x" type="button">Fechar</button><button class="go" type="button">Enviar</button></div>' +
      '</div></div>';

    var $ = function (s) { return root.querySelector(s); };
    var fab = $('.fab'), ov = $('.ov'), ta = $('textarea'), ct = $('.ct'), hp = $('.hp'), msg = $('.msg'), go = $('.go');
    var kind = 'bug';
    var tabs = root.querySelectorAll('.tabs button');
    tabs.forEach(function (b) {
      b.addEventListener('click', function () {
        kind = b.dataset.k;
        tabs.forEach(function (t) { t.setAttribute('aria-pressed', t === b ? 'true' : 'false'); });
      });
    });
    function open() { ov.classList.add('on'); msg.textContent = ''; setTimeout(function () { ta.focus(); }, 30); }
    function close() { ov.classList.remove('on'); fab.focus(); }
    fab.addEventListener('click', open);
    $('.x').addEventListener('click', close);
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab' && ov.classList.contains('on')) {
        var f = Array.prototype.slice.call(root.querySelectorAll('.box button:not([disabled]), .box textarea, .box input:not(.hp)'));
        var i = f.indexOf(root.activeElement);
        if (!f.length) return;
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); }
      }
      if (ov.classList.contains('on')) e.stopPropagation();
    });
    root.addEventListener('keyup', function (e) { if (ov.classList.contains('on')) e.stopPropagation(); });
    root.addEventListener('keypress', function (e) { if (ov.classList.contains('on')) e.stopPropagation(); });

    go.addEventListener('click', function () {
      var text = ta.value.trim();
      if (text.length < 5) { msg.textContent = 'Escreva um pouco mais.'; return; }
      if (hp.value) { close(); return; }
      var last = 0; try { last = +localStorage.getItem('pico.fb.t') || 0; } catch (e) {}
      if (Date.now() - last < 20000) { msg.textContent = 'Aguarde alguns segundos.'; return; }
      go.disabled = true; msg.textContent = 'Enviando...';
      var ac = window.AbortController ? new AbortController() : null;
      var tm = setTimeout(function () { if (ac) ac.abort(); }, 12000);
      fetch(URL_, {
        method: 'POST',
        signal: ac ? ac.signal : undefined,
        headers: { apikey: KEY, 'Content-Type': 'application/json', 'Content-Profile': 'feedback', Prefer: 'return=minimal' },
        body: JSON.stringify({
          app: APP, kind: kind, message: text.slice(0, 2000),
          contact: ct.value.trim().slice(0, 200) || null,
          page: location.pathname.slice(0, 300),
          ua: (navigator.userAgent || '').slice(0, 300)
        })
      }).then(function (r) {
        clearTimeout(tm);
        if (!r.ok) throw new Error(r.status);
        try { localStorage.setItem('pico.fb.t', String(Date.now())); } catch (e) {}
        ta.value = ''; msg.textContent = 'Valeu! Recebi.';
        setTimeout(function () { close(); msg.textContent = ''; }, 1400);
      }).catch(function () {
        clearTimeout(tm);
        msg.textContent = 'Não deu para enviar. Tente de novo mais tarde.';
      }).then(function () { go.disabled = false; });
    });
  });
})();
