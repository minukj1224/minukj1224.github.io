(function () {
  'use strict';
  var buttons = Array.prototype.slice.call(document.querySelectorAll('.topics button'));
  var topics = buttons.filter(function (b) { return b.dataset.topic; });
  var rows = Array.prototype.slice.call(document.querySelectorAll('.list .row'));
  var input = document.getElementById('q'), select = document.getElementById('venue');
  var info = document.querySelector('.list-info'), none = document.querySelector('.none'), more = document.querySelector('.more');
  var STEP = 20, state = { topic: '', venue: '', q: '', shown: STEP };

  function nameOf(id) {
    var b = topics.filter(function (x) { return x.dataset.topic === id; })[0];
    return b ? b.querySelector('span').textContent : '';
  }

  // ---- 목록 거르기
  function apply() {
    var words = state.q.toLowerCase().split(/\s+/).filter(Boolean), hit = 0;
    rows.forEach(function (r) {
      var ok = (!state.topic || r.dataset.topic === state.topic) && (!state.venue || r.dataset.venue === state.venue) &&
        words.every(function (w) { return r.dataset.find.indexOf(w) >= 0; });
      if (ok) hit++;
      r.hidden = !ok || hit > state.shown;
    });
    more.hidden = hit <= state.shown;
    none.hidden = hit > 0;
    var on = state.topic || state.venue || words.length;
    info.hidden = !on || !hit;
    if (on && hit) {
      var what = [state.topic && nameOf(state.topic), state.venue, words.length && '‘' + state.q.trim() + '’'].filter(Boolean).join(', ');
      info.innerHTML = '';
      info.append(what + ' 글 ' + hit + '편 ');
      var b = document.createElement('button'); b.type = 'button'; b.textContent = '전체 보기'; b.addEventListener('click', reset);
      info.append(b);
    }
    buttons.forEach(function (b) {
      var me = b.dataset.topic === state.topic, box = b.parentElement;
      b.setAttribute('aria-pressed', String(me));
      if (me) box.scrollLeft = b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2;   // 좁은 화면에서는 가로로 넘기는 목록이다
    });
  }
  function reset() {
    state.venue = select.value = ''; state.q = input.value = '';
    pick('');
  }
  function pick(id) {
    state.topic = id; state.shown = STEP;
    try { history.replaceState(null, '', id ? '#' + id : location.pathname + location.search); } catch (e) {}
    apply();
  }
  buttons.forEach(function (b) { b.addEventListener('click', function () { pick(b.dataset.topic === state.topic ? '' : b.dataset.topic); }); });
  input.addEventListener('input', function () { state.q = input.value; state.shown = STEP; apply(); });
  input.form.addEventListener('submit', function (e) { e.preventDefault(); });
  select.addEventListener('change', function () { state.venue = select.value; state.shown = STEP; apply(); });
  more.addEventListener('click', function () { state.shown += STEP; apply(); });
  document.querySelector('[data-reset]').addEventListener('click', reset);
  addEventListener('keydown', function (e) {
    if (e.key === '/' && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); input.focus(); }
  });

  var seen = {};
  rows.forEach(function (r) { var v = r.dataset.venue; if (v) seen[v] = (seen[v] || 0) + 1; });
  Object.keys(seen).sort(function (a, b) {
    return (+(b.match(/\d{4}/) || 0)) - (+(a.match(/\d{4}/) || 0)) || a.localeCompare(b);
  }).forEach(function (v) { select.add(new Option(v + ' (' + seen[v] + ')', v)); });

  function fromHash() {
    var id = decodeURIComponent(location.hash.slice(1));
    return topics.some(function (b) { return b.dataset.topic === id && !b.disabled; }) ? id : '';
  }
  state.topic = fromHash();
  addEventListener('hashchange', function () { var id = fromHash(); if (id !== state.topic) pick(id); });
  apply();

  // ---- 상단 그림: 가리킨 위치의 왼쪽은 원본을, 오른쪽은 처리 결과를 보여 준다
  var hero = document.querySelector('.hero');
  document.querySelectorAll('.pane:not(.photo) .im').forEach(function (im) {
    var pic = im.querySelector('.pic');
    function move(e) {
      hero.classList.add('go', 'done');   // 처음 나오는 움직임이 남아 있으면 끝낸다
      var p = pic.getBoundingClientRect(), b = im.getBoundingClientRect(), x = Math.min(Math.max(e.clientX, b.left), b.right);
      im.style.setProperty('--x', (x - p.left) / p.width * 100 + '%');
      im.style.setProperty('--at', x - b.left + 'px');
      im.classList.add('on');
    }
    function off() { im.classList.remove('on'); im.style.setProperty('--x', '0%'); }
    im.addEventListener('pointerdown', move); im.addEventListener('pointermove', move);
    im.addEventListener('pointerleave', off); im.addEventListener('pointercancel', off);
  });
  document.querySelectorAll('.pane a').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault(); pick(a.hash.slice(1));
      document.querySelector('.index').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  });
})();
