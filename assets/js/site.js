(function () {
  'use strict';
  var root = document.documentElement;
  function $(q, el) { return (el || document).querySelector(q); }
  function $$(q, el) { return Array.prototype.slice.call((el || document).querySelectorAll(q)); }
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

  // 밝은 화면 / 어두운 화면
  var toggle = $('[data-theme-toggle]');
  function setTheme(t) {
    root.dataset.theme = t;
    if (toggle) toggle.setAttribute('aria-label', t === 'dark' ? '밝은 화면으로 보기' : '어두운 화면으로 보기');
  }
  setTheme(root.dataset.theme || 'light');
  if (toggle) toggle.addEventListener('click', function () {
    var t = root.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(t);
    try { localStorage.setItem('theme', t); } catch (e) {}
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
    var saved; try { saved = localStorage.getItem('theme'); } catch (x) {}
    if (!saved) setTheme(e.matches ? 'dark' : 'light');
  });

  // 휴대폰 메뉴
  var top = $('.top'), menu = $('[data-menu]');
  if (menu) {
    var setMenu = function (on) { top.classList.toggle('menu-open', on); menu.setAttribute('aria-expanded', on); };
    menu.addEventListener('click', function () { setMenu(!top.classList.contains('menu-open')); });
    $('.nav').addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('click', function (e) { if (!top.contains(e.target)) setMenu(false); });
  }

  // 메뉴에서 펼쳐지는 주제 목록. 마우스를 올리거나 화살표를 누르면 열린다
  var holders = $$('.has-panel'), wide = matchMedia('(min-width: 761px)'), timer, openedAt = 0;
  function openPanel(li, hovered) {
    clearTimeout(timer);
    if (li && !li.classList.contains('open')) openedAt = hovered ? Date.now() : 0;
    holders.forEach(function (h) {
      h.classList.toggle('open', h === li);
      $('.more', h).setAttribute('aria-expanded', h === li);
    });
    top.classList.toggle('panel-open', !!li);
    if (!li) return;
    var p = $('.panel', li);
    p.style.removeProperty('--shift');
    var r = p.getBoundingClientRect(), over = Math.max(0, r.right - root.clientWidth + 16) || Math.min(0, r.left - 16);
    if (over) p.style.setProperty('--shift', -over + 'px');
  }
  holders.forEach(function (h) {
    var hover = function (li, wait) { return function (e) {
      if (e.pointerType !== 'mouse' || !wide.matches) return;
      clearTimeout(timer); timer = setTimeout(function () { openPanel(li, true); }, wait);
    }; };
    h.addEventListener('pointerenter', hover(h, 60));
    h.addEventListener('pointerleave', hover(null, 220));
    $('.more', h).addEventListener('click', function () {
      if (!h.classList.contains('open')) openPanel(h); else if (Date.now() - openedAt > 400) openPanel(null);
    });
    $('.panel', h).addEventListener('click', function (e) { if (e.target.closest('a')) openPanel(null); });
    h.addEventListener('focusout', function (e) { if (e.relatedTarget && !h.contains(e.relatedTarget) && h.classList.contains('open')) openPanel(null); });
  });
  document.addEventListener('click', function (e) { if (top.classList.contains('panel-open') && !e.target.closest('.has-panel')) openPanel(null); });
  document.addEventListener('keydown', function (e) {
    var h = e.key === 'Escape' && $('.has-panel.open');
    if (!h) return;
    if (h.contains(document.activeElement)) $('.more', h).focus();
    openPanel(null);
  });

  // 홈에서는 사진 위에 있는 동안 위쪽 메뉴의 바탕을 비워 둔다
  if ($('.cover')) {
    var setTop = function () { top.classList.toggle('solid', scrollY > 24); };
    setTop();
    addEventListener('scroll', setTop, { passive: true });
  }

  // 오늘 방문자 수. 브라우저마다 하루(한국 날짜)에 한 번만 센다. 수를 읽지 못하면 아무것도 보이지 않는다
  function visits(name) {
    var label = $('.today'), home = $('link[rel="canonical"]'), seen = true;
    if (!label || !window.fetch || navigator.webdriver || /bot|crawl|spider|headless|lighthouse/i.test(navigator.userAgent)) return;
    var day = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
    // 실제 주소에서만 센다. 저장소를 막은 브라우저는 다시 들어온 것인지 알 수 없어 세지 않는다
    if (home && new URL(home.href).origin === location.origin) try { seen = localStorage.getItem('visit') === day; localStorage.setItem('visit', day); } catch (e) { seen = true; }
    fetch('https://abacus.jasoncameron.dev/' + (seen ? 'get/' : 'hit/') + name + '/' + day, { cache: 'no-store', keepalive: true }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (d) {
      if (!(d.value > 0)) return;
      $('b', label).textContent = d.value.toLocaleString('ko-KR');
      label.hidden = false;
    }).catch(function () { if (!seen) localStorage.removeItem('visit'); });
  }
  if (document.body.dataset.visitors) visits(document.body.dataset.visitors);

  // 글 검색
  var finder, posts;
  function openFinder() {
    if (!window.HTMLDialogElement) return;
    if (!finder) {
      finder = el('<dialog class="finder" aria-label="글 검색"><label>' + $('.find-btn .ic').outerHTML +
        '<span class="sr">글 검색</span><input type="search" placeholder="모델, 제목, 태그 검색" autocomplete="off" spellcheck="false"></label><ul></ul><p class="empty" hidden>찾는 글이 없습니다.</p></dialog>');
      document.body.append(finder);
      var input = $('input', finder), list = $('ul', finder), at = 0;
      var mark = function (i) {
        var li = list.children;
        if (!li.length) return;
        at = (i + li.length) % li.length;
        for (var k = 0; k < li.length; k++) li[k].classList.toggle('on', k === at);
        li[at].scrollIntoView({ block: 'nearest' });
      };
      var show = function () {
        var words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
        var hit = (posts || []).filter(function (p) { return words.every(function (w) { return p.find.indexOf(w) >= 0; }); });
        if (words.length) hit.sort(function (a, b) { return score(b, words) - score(a, words); });
        list.textContent = '';
        hit.slice(0, 12).forEach(function (p) {
          var li = el('<li><a><b></b><small></small></a></li>'), a = li.firstElementChild;
          a.href = p.u; $('b', a).textContent = p.s || p.f; if (!p.s && p.k === '논문리뷰') $('b', a).className = 'name'; $('small', a).textContent = (p.v || p.t).split(' (')[0];
          if (p.s) { var n = document.createElement('span'); n.className = 'name'; n.textContent = p.f; a.append(n); }
          list.append(li);
        });
        $('.empty', finder).hidden = hit.length > 0 || !posts;
        mark(0);
      };
      var score = function (p, words) {
        var s = p.s.toLowerCase(), f = p.f.toLowerCase();
        return words.reduce(function (n, w) { return n + (s === w ? 8 : s.indexOf(w) === 0 ? 4 : s.indexOf(w) > 0 ? 2 : 0) + (f.indexOf(w) >= 0 ? 1 : 0); }, 0);
      };
      input.addEventListener('input', show);
      input.addEventListener('keydown', function (e) {
        if (e.isComposing) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); mark(at + 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); mark(at - 1); }
        else if (e.key === 'Enter' && list.children[at]) { e.preventDefault(); list.children[at].firstElementChild.click(); }
      });
      finder.addEventListener('click', function (e) { if (e.target === finder) finder.close(); });
      fetch($('.find-btn').dataset.find).then(function (r) { return r.json(); }).then(function (d) {
        posts = d.map(function (p) { p.find = [p.s, p.f, p.v, p.t, p.g, p.k].join(' ').toLowerCase(); return p; });
        show();
      });
    }
    finder.showModal();
    $('input', finder).select();
  }
  $$('.find-btn').forEach(function (b) { b.addEventListener('click', openFinder); });
  addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || $('dialog[open]')) return;
    e.preventDefault(); openFinder();
  });

  // 그림 크게 보기. 아키텍처 페이지에서는 옆 그림으로 넘길 수 있다
  var plots = $$('.prose .plot img');
  plots.forEach(function (img) {
    var a = document.createElement('a'), pic = img.closest('picture') || img;
    a.href = img.getAttribute('src'); a.dataset.zoom = ''; a.dataset.w = img.getAttribute('width') * 2; a.dataset.h = img.getAttribute('height') * 2;
    a.dataset.text = ''; a.setAttribute('aria-label', '그림 크게 보기');
    pic.before(a); a.append(pic);
  });
  var box, now, set;
  function paint(a) {
    now = a;
    var r = a.dataset.w / a.dataset.h, img = $('.zoom-pic img', box);
    box.style.setProperty('--r', r); box.style.setProperty('--n', a.dataset.w);
    img.src = a.href; img.width = a.dataset.w; img.height = a.dataset.h; img.alt = a.dataset.text || a.getAttribute('aria-label') || '';
    $('p b', box).textContent = a.dataset.name || '';
    $('p span', box).textContent = a.dataset.text || '';
    var go = $('.go', box); go.hidden = !a.dataset.post; if (a.dataset.post) go.href = a.dataset.post;
    $$('.step', box).forEach(function (b) { b.hidden = set.length < 2; });
    var pic = $('.zoom-pic', box); pic.scrollLeft = pic.scrollTop = 0;
  }
  function step(d) { if (set.length > 1) paint(set[(set.indexOf(now) + d + set.length) % set.length]); }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-zoom]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || !window.HTMLDialogElement) return;
    e.preventDefault();
    if (!box) {
      var arrow = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg>';
      box = el('<dialog class="zoom" aria-label="그림 크게 보기"><div class="zoom-in"><div class="zoom-bar"><p><b></b><span></span></p>' +
        '<button type="button" class="step" aria-label="앞 그림">' + arrow + '</button><button type="button" class="step fore" aria-label="다음 그림">' + arrow + '</button>' +
        '<a class="go">리뷰 읽기</a><button type="button" class="shut">닫기</button></div><div class="zoom-pic" tabindex="-1"><img></div></div></dialog>');
      document.body.append(box);
      var b = $$('.step', box);
      b[0].addEventListener('click', function () { step(-1); });
      b[1].addEventListener('click', function () { step(1); });
      $('.shut', box).addEventListener('click', function () { box.close(); });
      $('.zoom-pic', box).addEventListener('click', function (e) { if (e.target === this) box.close(); });
      box.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); });
    }
    set = a.closest('.wall') ? $$('.wall li:not([hidden]) [data-zoom]') : [a];
    paint(a);
    box.showModal();
  });

  // 아키텍처 페이지: 주제로 거르기
  var wall = $('.wall');
  if (wall) {
    var chips = $$('.wall-wrap .topics button');
    var only = function (id) {
      if (!chips.some(function (b) { return b.dataset.topic === id; })) id = '';
      chips.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.topic === id); });
      $$('li', wall).forEach(function (li) { li.hidden = !!id && li.dataset.topic !== id; });
    };
    chips.forEach(function (b) { b.addEventListener('click', function () {
      only(b.dataset.topic);
      history.replaceState(null, '', b.dataset.topic ? '#' + b.dataset.topic : location.pathname);
    }); });
    var fromHash = function () { only(decodeURIComponent(location.hash.slice(1))); };
    addEventListener('hashchange', fromHash); fromHash();
  }

  // 전체 글: 종류, 주제, 학회, 검색어로 거르기
  var archive = $('.archive');
  if (archive) {
    var rows = $$('.r', archive), q = $('#q'), ven = $('#venue'), kinds = $$('[data-kind]', $('.kinds-sel')), tops = $$('.topics button', archive);
    var st = { kind: '', topic: '', venue: '' }, count = {};
    rows.forEach(function (r) { if (r.dataset.venue) count[r.dataset.venue] = (count[r.dataset.venue] || 0) + 1; });
    Object.keys(count).sort(function (a, b) { return count[b] - count[a] || a.localeCompare(b); }).forEach(function (v) { ven.append(new Option(v + ' (' + count[v] + ')', v)); });
    var draw = function () {
      var words = q.value.toLowerCase().split(/\s+/).filter(Boolean), n = 0;
      rows.forEach(function (r) {
        var d = r.dataset, on = (!st.kind || d.kind === st.kind) && (!st.topic || d.topic === st.topic) && (!st.venue || d.venue === st.venue) && words.every(function (w) { return d.find.indexOf(w) >= 0; });
        r.hidden = !on; if (on) n++;
      });
      kinds.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.kind === st.kind); });
      tops.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.topic === st.topic); });
      ven.value = st.venue;
      $$('.nav a').forEach(function (a) {
        var h = a.hash.slice(1), first = !a.closest('.panel'), on;
        if (h && a.pathname === location.pathname) on = h === st.kind || h === st.topic || (h === 'papers' && !!st.topic && first);
        else if (first && $('#panel-series', a.parentNode)) on = st.kind === 'image-processing';
        else return;
        if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      $('.list-info', archive).textContent = '글 ' + n + '편';
      var chosen = tops.filter(function (b) { return b.dataset.topic === st.topic; })[0];
      $('h1', archive).textContent = chosen ? chosen.firstElementChild.textContent : { papers: '논문 리뷰', 'image-processing': '영상처리' }[st.kind] || '전체 글';
      $('.none', archive).hidden = n > 0;
    };
    var read = function () {
      var h = decodeURIComponent(location.hash.slice(1));
      if (h === 'papers' || h === 'image-processing') { st.kind = h; st.topic = ''; }
      else if (tops.some(function (b) { return b.dataset.topic === h; })) { st.kind = ''; st.topic = h; }
      else { st.kind = ''; st.topic = ''; }
      draw();
    };
    var write = function () { var h = st.topic || st.kind; history.replaceState(null, '', h ? '#' + h : location.pathname); draw(); };
    kinds.forEach(function (b) { b.addEventListener('click', function () { st.kind = b.dataset.kind; st.topic = ''; write(); }); });
    tops.forEach(function (b) { b.addEventListener('click', function () { st.topic = st.topic === b.dataset.topic ? '' : b.dataset.topic; st.kind = ''; write(); }); });
    ven.addEventListener('change', function () { st.venue = ven.value; draw(); });
    q.addEventListener('input', draw);
    q.form.addEventListener('submit', function (e) { e.preventDefault(); });
    $('[data-reset]', archive).addEventListener('click', function () { st = { kind: '', topic: '', venue: '' }; q.value = ''; write(); });
    addEventListener('hashchange', read); read();
  }

  // 예전 주소: 홈의 #주제는 전체 글의 #주제로 옮겼다
  var all = $('.is-home .latest .sec-head a');
  if (all && /^#[a-z-]+$/.test(location.hash) && !document.getElementById(location.hash.slice(1))) location.replace(all.href.split('#')[0] + location.hash);

  var prose = $('.post .prose');
  if (!prose) return;

  // 제목 옆 링크
  var heads = $$('h2[id], h3[id]', prose);
  heads.forEach(function (h) {
    var t = h.lastChild, m = t && t.nodeType === 3 && /^(.*\S)?\s+(\((?:식|Table|Figure|Algorithm|알고리즘)[^()]*\))$/.exec(t.data);
    if (m) { var n = document.createElement('small'); n.textContent = m[2]; t.data = (m[1] || '') + ' '; h.append(n); }
    var a = document.createElement('a');
    a.className = 'anchor'; a.href = '#' + h.id; a.textContent = '#';
    a.setAttribute('aria-label', '이 절의 링크');
    h.appendChild(a);
  });

  // 코드 복사
  $$('div.highlight', prose).forEach(function (code) {
    if ($('div.highlight', code) || !navigator.clipboard) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'copy'; b.textContent = '복사';
    b.addEventListener('click', function () {
      navigator.clipboard.writeText($('pre', code).innerText).then(function () {
        b.textContent = '복사됨'; setTimeout(function () { b.textContent = '복사'; }, 1500);
      });
    });
    code.appendChild(b);
  });

  // 표: 글이 너무 좁게 꺾이는 칸은 폭을 넓힌다. 표가 화면보다 넓어지면 옆으로 밀어서 본다
  function widen() {
    $$('.scroll table', prose).forEach(function (t) {
      var cols = {};
      $$('tr', t).forEach(function (tr) {
        $$('th, td', tr).forEach(function (c, i) { if (!c.style.minWidth && c.offsetWidth < 118 && c.firstChild && lines(c) > 3) cols[i] = 1; });
      });
      Object.keys(cols).forEach(function (i) { var c = $('tr', t).children[i]; if (c) c.style.minWidth = '8.5em'; });
    });
  }
  function lines(c) { var r = document.createRange(); r.selectNodeContents(c); return r.getBoundingClientRect().height / 23; }
  widen();

  // 목차: 지금 읽는 절 표시. 작은 절은 지금 읽는 큰 절의 것만 펼친다
  var toc = $('.toc');
  if (!toc) return;
  var narrow = matchMedia('(max-width: 1100px)'), nowText = $('.toc-now', toc);
  narrow.addEventListener('change', function () { toc.open = !narrow.matches; unfold(cur); });
  toc.addEventListener('click', function (e) { if (narrow.matches && e.target.closest('nav a')) toc.open = false; });
  document.addEventListener('click', function (e) { if (narrow.matches && toc.open && !toc.contains(e.target)) toc.open = false; });
  var links = {}, groups = [];
  $$('li', toc).forEach(function (li) {
    var a = li.firstElementChild;
    links[decodeURIComponent(a.hash.slice(1))] = a;
    if (li.className === 'l2' || !groups.length) groups.push([]);
    groups[groups.length - 1].push(li);
  });
  function unfold(a) {
    groups.forEach(function (g) {
      var on = narrow.matches || !groups[1] || g.indexOf(a && a.parentElement) >= 0;
      g.forEach(function (li) { if (li.className === 'l3') li.hidden = !on; });
    });
  }
  var cur = null, wait = false;
  function spy() {
    wait = false;
    var h = null;
    for (var i = 0; i < heads.length; i++) { if (heads[i].getBoundingClientRect().top <= 130) h = heads[i]; else break; }
    var a = h ? links[h.id] : null, first = links[(heads[0] || {}).id];
    if (!a && !narrow.matches) a = first;
    if (a === cur && nowText.textContent) return;
    if (cur) cur.removeAttribute('aria-current');
    cur = a;
    unfold(a);
    nowText.textContent = (a || first || {}).textContent || '';
    if (!a) return;
    a.setAttribute('aria-current', 'true');
    if (!narrow.matches) {
      var r = a.getBoundingClientRect(), b = toc.getBoundingClientRect();
      if (r.top < b.top + 40 || r.bottom > b.bottom - 40) toc.scrollTop += r.top - b.top - b.height / 2;
    }
  }
  addEventListener('scroll', function () { if (!wait) { wait = true; requestAnimationFrame(spy); } }, { passive: true });
  spy();
})();
