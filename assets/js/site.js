(function () {
  'use strict';
  var root = document.documentElement;

  // 밝은 화면 / 어두운 화면
  var toggle = document.querySelector('[data-theme-toggle]');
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

  var top = document.querySelector('.top');
  function stick() { top.classList.toggle('stuck', scrollY > 8); }
  addEventListener('scroll', stick, { passive: true });
  stick();

  // 글 머리의 그림을 화면 전체로 본다
  var plate = document.querySelector('.plate');
  if (plate && window.HTMLDialogElement) {
    var fig = plate.closest('figure'), box;
    var open = function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (!box) {
        box = document.createElement('dialog');
        box.className = 'zoom';
        box.innerHTML = '<div class="zoom-in"><div class="zoom-bar"><p></p><button type="button">닫기</button></div><div class="zoom-pic" tabindex="-1"></div></div>';
        var img = plate.firstElementChild.cloneNode();
        box.setAttribute('aria-label', img.alt);
        box.querySelector('p').textContent = fig.querySelector('figcaption span').textContent.replace(/\s+/g, ' ').trim();
        box.querySelector('.zoom-pic').append(img);
        box.style.cssText = plate.style.cssText;
        box.addEventListener('click', function (e) { if (e.target !== img) box.close(); });
        document.body.append(box);
      }
      box.showModal();
      var pic = box.querySelector('.zoom-pic');
      pic.scrollLeft = 0; pic.scrollTop = 0;
    };
    var see = document.createElement('button');
    see.type = 'button'; see.textContent = '크게 보기';
    see.addEventListener('click', open);
    plate.addEventListener('click', open);
    fig.querySelector('figcaption').append(see);
  }

  var prose = document.querySelector('.post .prose');
  if (!prose) return;

  // 제목 옆 링크
  var heads = Array.prototype.slice.call(prose.querySelectorAll('h2[id], h3[id]'));
  heads.forEach(function (h) {
    var a = document.createElement('a');
    a.className = 'anchor'; a.href = '#' + h.id; a.textContent = '#';
    a.setAttribute('aria-label', '이 절의 링크');
    h.appendChild(a);
  });

  // 코드 복사
  prose.querySelectorAll('div.highlight').forEach(function (box) {
    if (box.querySelector('div.highlight') || !navigator.clipboard) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'copy'; b.textContent = '복사';
    b.addEventListener('click', function () {
      navigator.clipboard.writeText(box.querySelector('pre').innerText).then(function () {
        b.textContent = '복사됨'; setTimeout(function () { b.textContent = '복사'; }, 1500);
      });
    });
    box.appendChild(b);
  });

  // 목차: 지금 읽는 절 표시
  var toc = document.querySelector('.toc');
  if (!toc) return;
  var narrow = matchMedia('(max-width: 1100px)');
  function fold() { toc.open = !narrow.matches; }
  fold(); narrow.addEventListener('change', function () { fold(); unfold(now); });
  // 작은 절은 지금 읽는 큰 절의 것만 펼친다
  var links = {}, groups = [];
  toc.querySelectorAll('li').forEach(function (li) {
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
  var now = null, wait = false;
  function spy() {
    wait = false;
    var cur = heads[0];
    for (var i = 0; i < heads.length; i++) { if (heads[i].getBoundingClientRect().top <= 130) cur = heads[i]; else break; }
    var a = cur && links[cur.id];
    if (a === now) return;
    if (now) now.removeAttribute('aria-current');
    now = a;
    unfold(a);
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
