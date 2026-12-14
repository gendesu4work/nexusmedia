// Opening animation: the logo sketches itself in pencil strokes in the middle of the screen,
// turns into the full-colour logo, then shrinks and flies to the logo in the top-left of the header.
// Plays every time the page opens unless turned off in Settings (see the head script in index.html).
// A click, tap or key press skips it.
(function () {
  var root = document.documentElement;
  if (!root.classList.contains('intro')) return;
  var overlay = document.getElementById('intro');
  var stage = overlay.querySelector('.intro__stage');
  var sketch = stage.querySelector('svg');
  var clean = stage.querySelector('.intro__clean');
  var anims = [], done = false;
  function finish() {
    if (done) return; done = true;
    root.classList.remove('intro'); overlay.remove();
  }
  function skip() { anims.forEach(function (a) { a.finish(); }); finish(); }
  overlay.addEventListener('click', skip);
  addEventListener('keydown', skip, { once: true });
  setTimeout(finish, 9000); // safety net
  function anim(el, frames, opts) { opts.fill = 'forwards'; var a = el.animate(frames, opts); anims.push(a); return a; }
  var ease = 'cubic-bezier(.65,0,.35,1)';

  // 1. draw: ball, rim and net, outline, then the flames from red to yellow; light passes trail the heavy one
  var drawEnd = 0;
  stage.querySelectorAll('.sk').forEach(function (p) {
    var delay = +p.dataset.d, duration = +p.dataset.t;
    drawEnd = Math.max(drawEnd, delay + duration);
    anim(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { delay: delay, duration: duration, easing: 'cubic-bezier(.4,0,.2,1)' });
  });

  // 2. the sketch settles into the full-colour logo
  anim(sketch, [{ opacity: 1 }, { opacity: 0 }], { delay: drawEnd + 100, duration: 420 });
  anim(clean, [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'scale(1)' }], { delay: drawEnd + 100, duration: 420, easing: ease });

  // 3. fly to the header logo (measured at that moment, so it lands right at any screen size)
  setTimeout(function () {
    if (done) return;
    var target = document.querySelector('header .logoimg');
    if (!target || !target.getBoundingClientRect().width) { anim(overlay, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }).onfinish = finish; return; }
    var from = stage.getBoundingClientRect(), t = target.getBoundingClientRect();
    // the header image is square with the artwork centred in 96% of it
    var aw = t.width * 0.96, ah = aw * from.height / from.width;
    var k = aw / from.width;
    var dx = t.left + (t.width - aw) / 2 - from.left, dy = t.top + (t.height - ah) / 2 - from.top;
    stage.style.transformOrigin = '0 0';
    anim(stage, [{ transform: 'none' }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ')' }], { duration: 850, easing: 'cubic-bezier(.7,0,.2,1)' });
    anim(clean, [{ filter: 'drop-shadow(0 0 28px rgb(255 110 30 / .5))' }, { filter: 'drop-shadow(0 0 0 rgb(255 110 30 / 0))' }], { duration: 850 });
    overlay.style.background = 'transparent';
    var bg = document.createElement('div');
    bg.style.cssText = 'position:absolute;inset:0;background:var(--bg);z-index:-1';
    overlay.prepend(bg);
    anim(bg, [{ opacity: 1 }, { opacity: 0 }], { delay: 120, duration: 650, easing: 'ease-out' });
    setTimeout(finish, 870);
  }, drawEnd + 100 + 420 + 300);
})();
