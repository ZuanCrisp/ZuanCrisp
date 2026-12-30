/* Stack: game balok jatuh tanpa akhir, section "Play" di halaman utama. */
(function(){
  if (window.top !== window.self || !document.getElementById("board")) return;

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var COLS = 10, ROWS = 20;
  /* bentuk balok (4 sel); palet warna sendiri, sengaja dipasangkan berbeda dari game balok terkenal */
  var SHAPES = {
    I: {c:"#ff7a6b", m:[[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]]},
    O: {c:"#6aa9ff", m:[[1,1],[1,1]]},
    T: {c:"#a7e05a", m:[[0,1,0],[1,1,1],[0,0,0]]},
    S: {c:"#ff8fc7", m:[[0,1,1],[1,1,0],[0,0,0]]},
    Z: {c:"#ffc75f", m:[[1,1,0],[0,1,1],[0,0,0]]},
    J: {c:"#b58cff", m:[[1,0,0],[1,1,1],[0,0,0]]},
    L: {c:"#5fd4d0", m:[[0,0,1],[1,1,1],[0,0,0]]}
  };
  var KICKS = [[0,0],[-1,0],[1,0],[0,-1],[-2,0],[2,0]];

  /* efek suara: dibuat langsung oleh Web Audio, tanpa file audio */
  var audio = null, master = null, soundOn = true;
  try { soundOn = localStorage.getItem("stack-sound") !== "off"; } catch (e) {}
  function ac(){
    if (!audio){
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      audio = new C();
      /* penguat + kompresor: cukup keras tanpa pecah */
      var comp = audio.createDynamicsCompressor();
      master = audio.createGain();
      master.gain.value = 2.6;
      master.connect(comp);
      comp.connect(audio.destination);
    }
    if (audio.state === "suspended") audio.resume();
    return audio;
  }
  /* browser baru mengizinkan suara setelah interaksi pertama: siapkan audio saat itu */
  function unlock(){ if (soundOn) ac(); }
  var playSection = document.getElementById("play");
  playSection.addEventListener("pointerdown", unlock, {once:true});
  function tone(freq, dur, type, vol, slideTo, delay){
    if (!soundOn) return;
    var a = ac();
    if (!a) return;
    var t = a.currentTime + 0.01 + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }
  var SFX = {
    move:   function(){ tone(240, 0.035, "square", 0.02); },
    rotate: function(){ tone(420, 0.06, "triangle", 0.05, 640); },
    soft:   function(){ tone(170, 0.025, "square", 0.012); },
    drop:   function(){ tone(150, 0.16, "sine", 0.16, 55); tone(90, 0.08, "square", 0.025); },
    lock:   function(){ tone(120, 0.07, "triangle", 0.06); },
    clear:  function(n){ [523, 659, 784, 1047].slice(0, n).forEach(function(f, i){ tone(f, 0.14, "triangle", 0.07, null, i * 0.07); }); if (n === 4) tone(1568, 0.3, "triangle", 0.05, null, 0.3); },
    level:  function(){ [523, 659, 784, 1047, 1319].forEach(function(f, i){ tone(f, 0.1, "square", 0.03, null, 0.35 + i * 0.06); }); },
    reset:  function(){ tone(880, 0.6, "sawtooth", 0.045, 90); },
    start:  function(){ tone(392, 0.08, "triangle", 0.05); tone(587, 0.14, "triangle", 0.05, null, 0.09); }
  };

  var board = document.getElementById("board"), ctx = board.getContext("2d");
  var nextCv = document.getElementById("next"), nctx = nextCv.getContext("2d");
  var overlay = document.getElementById("overlay"), ovTitle = document.getElementById("ovTitle"), ovText = document.getElementById("ovText");
  var startBtn = document.getElementById("startBtn"), pauseBtn = document.getElementById("pauseBtn");
  var scoreEl = document.getElementById("score"), linesEl = document.getElementById("lines"), levelEl = document.getElementById("level");
  var resetsEl = document.getElementById("resets"), bestEl = document.getElementById("best"), statusEl = document.getElementById("status");

  var grid, piece, nextType, bag = [], score = 0, lines = 0, level = 1, resets = 0, best = 0;
  var running = false, paused = false, dropAcc = 0, last = 0, cell = 20, flash = 0, clearing = null;
  var CLEAR_MS = 380;

  try { best = parseInt(localStorage.getItem("stack-best"), 10) || 0; } catch (e) {}
  bestEl.textContent = best;

  function emptyGrid(){
    var g = [];
    for (var r = 0; r < ROWS; r++){ g.push(new Array(COLS).fill(null)); }
    return g;
  }
  function takeType(){
    if (!bag.length){
      bag = Object.keys(SHAPES);
      for (var i = bag.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)); var t = bag[i]; bag[i] = bag[j]; bag[j] = t; }
    }
    return bag.pop();
  }
  function spawn(){
    var type = nextType || takeType();
    nextType = takeType();
    var m = SHAPES[type].m.map(function(row){ return row.slice(); });
    piece = {type:type, m:m, x:Math.floor((COLS - m[0].length) / 2), y:type === "I" ? -1 : 0};
    drawNext();
    if (collides(piece.m, piece.x, piece.y)) topOut();
  }
  function collides(m, x, y){
    for (var r = 0; r < m.length; r++){
      for (var c = 0; c < m[r].length; c++){
        if (!m[r][c]) continue;
        var gx = x + c, gy = y + r;
        if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
        if (gy >= 0 && grid[gy][gx]) return true;
      }
    }
    return false;
  }
  function rotate(m, dir){
    var n = m.length, out = [];
    for (var r = 0; r < n; r++){
      out.push([]);
      for (var c = 0; c < n; c++){ out[r].push(dir > 0 ? m[n - 1 - c][r] : m[c][n - 1 - r]); }
    }
    return out;
  }
  function tryRotate(dir){
    if (piece.type === "O") return;
    var m = rotate(piece.m, dir);
    for (var i = 0; i < KICKS.length; i++){
      var nx = piece.x + KICKS[i][0], ny = piece.y + KICKS[i][1];
      if (!collides(m, nx, ny)){ piece.m = m; piece.x = nx; piece.y = ny; SFX.rotate(); return; }
    }
  }
  function canAct(){ return running && !paused && !clearing && piece; }
  function move(dx){ if (!collides(piece.m, piece.x + dx, piece.y)){ piece.x += dx; SFX.move(); } }
  function softDrop(){
    if (!collides(piece.m, piece.x, piece.y + 1)){ piece.y++; addScore(1); SFX.soft(); }
    else lock();
    dropAcc = 0;
  }
  function hardDrop(){
    var d = 0;
    while (!collides(piece.m, piece.x, piece.y + 1)){ piece.y++; d++; }
    addScore(d * 2);
    SFX.drop();
    lock(true);
  }
  function lock(quiet){
    if (!quiet) SFX.lock();
    for (var r = 0; r < piece.m.length; r++){
      for (var c = 0; c < piece.m[r].length; c++){
        if (!piece.m[r][c]) continue;
        var gy = piece.y + r;
        if (gy < 0){ topOut(); return; }
        grid[gy][piece.x + c] = SHAPES[piece.type].c;
      }
    }
    piece = null;
    /* baris penuh: berkedip dulu, baru dihapus dan balok di atasnya turun */
    var full = [];
    for (var fr = 0; fr < ROWS; fr++){ if (grid[fr].every(function(v){ return v; })) full.push(fr); }
    if (full.length){
      clearing = {rows:full, t:0};
      SFX.clear(full.length);
      return;
    }
    spawn();
  }
  function finishClear(){
    var rows = clearing.rows, cleared = rows.length;
    clearing = null;
    rows.sort(function(a, b){ return a - b; }).forEach(function(r){
      grid.splice(r, 1);
      grid.unshift(new Array(COLS).fill(null));
    });
    addScore([0, 100, 300, 500, 800][cleared] * level);
    lines += cleared;
    var prevLevel = level;
    level = 1 + Math.floor(lines / 10);
    if (level > prevLevel) SFX.level();
    linesEl.textContent = lines;
    levelEl.textContent = level;
    statusEl.textContent = cleared + (cleared === 1 ? " line" : " lines") + " cleared. Score " + score + ".";
    spawn();
  }
  function addScore(n){
    score += n;
    scoreEl.textContent = score;
    if (score > best){
      best = score;
      bestEl.textContent = best;
      try { localStorage.setItem("stack-best", best); } catch (e) {}
    }
  }
  /* tanpa game over: papan penuh dikosongkan, skor tetap berjalan */
  function topOut(){
    grid = emptyGrid();
    resets++;
    resetsEl.textContent = resets;
    flash = 1;
    SFX.reset();
    statusEl.textContent = "The board filled up and was cleared. Keep going.";
    spawn();
  }
  function speed(){ return Math.max(90, 800 - (level - 1) * 70); }

  function resize(){
    var wrap = board.parentNode.parentNode;
    var narrow = window.innerWidth <= 560;
    /* lebar dua panel samping + jarak (desktop), atau 0 di layar sempit */
    var sideW = narrow ? 0 : (window.innerWidth <= 860 ? 2 * 132 + 2 * 12 : 2 * 150 + 2 * 16);
    var avail = Math.min(window.innerWidth - 44, wrap.parentNode.clientWidth || window.innerWidth);
    var byW = Math.floor((avail - sideW - 16) / COLS);
    var byH = Math.floor((window.innerHeight - (narrow ? 324 : 110)) / ROWS);
    cell = Math.max(16, Math.min(38, byW, Math.max(byH, 18)));
    var dpr = window.devicePixelRatio || 1;
    board.style.width = cell * COLS + "px";
    board.style.height = cell * ROWS + "px";
    board.width = cell * COLS * dpr;
    board.height = cell * ROWS * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var nw = nextCv.parentNode.clientWidth - 24;
    nextCv.style.width = nw + "px";
    nextCv.style.height = Math.round(nw * 0.75) + "px";
    nextCv.width = nw * dpr;
    nextCv.height = Math.round(nw * 0.75) * dpr;
    nctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
    drawNext();
  }

  /* balok bergaya bata: sisi atas-kiri terang, bawah-kanan gelap */
  function block(c2, x, y, s, color){
    var b = Math.max(2, Math.round(s * 0.14));
    c2.fillStyle = color;
    c2.fillRect(x + 1, y + 1, s - 2, s - 2);
    c2.fillStyle = "rgba(255,255,255,.38)";
    c2.fillRect(x + 1, y + 1, s - 2, b);
    c2.fillRect(x + 1, y + 1, b, s - 2);
    c2.fillStyle = "rgba(0,0,0,.30)";
    c2.fillRect(x + 1, y + s - 1 - b, s - 2, b);
    c2.fillRect(x + s - 1 - b, y + 1, b, s - 2);
  }
  /* bayangan pendaratan: kotak transparan dengan garis tepi warna balok */
  function ghost(c2, x, y, s, color){
    c2.fillStyle = hexA(color, 0.12);
    c2.fillRect(x + 1, y + 1, s - 2, s - 2);
    c2.strokeStyle = hexA(color, 0.55);
    c2.lineWidth = 1.2;
    c2.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3);
  }
  function hexA(hex, a){
    var n = parseInt(hex.slice(1), 16);
    return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  function draw(){
    if (!grid) return;
    var W = cell * COLS, H = cell * ROWS;
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0d0f10");
    bg.addColorStop(1, "#070707");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    /* grid samar sebagai panduan kolom dan baris */
    ctx.strokeStyle = "rgba(255,255,255,.035)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = 1; x < COLS; x++){ ctx.moveTo(x * cell + .5, 0); ctx.lineTo(x * cell + .5, H); }
    for (var y = 1; y < ROWS; y++){ ctx.moveTo(0, y * cell + .5); ctx.lineTo(W, y * cell + .5); }
    ctx.stroke();
    for (var r = 0; r < ROWS; r++){
      for (var c = 0; c < COLS; c++){ if (grid[r][c]) block(ctx, c * cell, r * cell, cell, grid[r][c]); }
    }
    if (clearing){
      var p = clearing.t / CLEAR_MS, on = Math.floor(clearing.t / 70) % 2 === 0;
      clearing.rows.forEach(function(row){
        ctx.fillStyle = on ? "rgba(255,255,255,.95)" : "rgba(95,212,208,.85)";
        var shrink = Math.max(0, p - 0.45) / 0.55 * (W / 2);
        ctx.fillRect(shrink, row * cell, W - shrink * 2, cell);
      });
    }
    if (piece){
      var gy = piece.y;
      while (!collides(piece.m, piece.x, gy + 1)) gy++;
      var col = SHAPES[piece.type].c;
      for (var pr = 0; pr < piece.m.length; pr++){
        for (var pc = 0; pc < piece.m[pr].length; pc++){
          if (!piece.m[pr][pc]) continue;
          if (gy + pr >= 0 && gy !== piece.y) ghost(ctx, (piece.x + pc) * cell, (gy + pr) * cell, cell, col);
        }
      }
      for (var qr = 0; qr < piece.m.length; qr++){
        for (var qc = 0; qc < piece.m[qr].length; qc++){
          if (piece.m[qr][qc] && piece.y + qr >= 0) block(ctx, (piece.x + qc) * cell, (piece.y + qr) * cell, cell, col);
        }
      }
    }
    if (flash > 0){
      ctx.fillStyle = "rgba(95,212,208," + (flash * 0.35) + ")";
      ctx.fillRect(0, 0, W, H);
    }
  }
  function drawNext(){
    var w = parseFloat(nextCv.style.width) || 96, h = parseFloat(nextCv.style.height) || 72;
    nctx.clearRect(0, 0, w, h);
    if (!nextType) return;
    var m = SHAPES[nextType].m, s = Math.floor(Math.min(w, h) / 4);
    var cells = [];
    m.forEach(function(row, r){ row.forEach(function(v, c){ if (v) cells.push([c, r]); }); });
    var minC = Math.min.apply(null, cells.map(function(a){ return a[0]; })), maxC = Math.max.apply(null, cells.map(function(a){ return a[0]; }));
    var minR = Math.min.apply(null, cells.map(function(a){ return a[1]; })), maxR = Math.max.apply(null, cells.map(function(a){ return a[1]; }));
    var ox = (w - (maxC - minC + 1) * s) / 2, oy = (h - (maxR - minR + 1) * s) / 2;
    cells.forEach(function(a){ block(nctx, ox + (a[0] - minC) * s, oy + (a[1] - minR) * s, s, SHAPES[nextType].c); });
  }

  function loop(t){
    if (!running) return;
    var dt = Math.min(100, t - (last || t));
    last = t;
    if (!paused){
      playMs += dt;
      if (clearing){
        clearing.t += dt;
        if (clearing.t >= CLEAR_MS){ finishClear(); dropAcc = 0; }
      } else if (piece){
        dropAcc += dt;
        if (dropAcc >= speed()){
          dropAcc = 0;
          if (!collides(piece.m, piece.x, piece.y + 1)) piece.y++;
          else lock();
        }
      }
      if (flash > 0) flash = Math.max(0, flash - dt / 600);
      draw();
    }
    requestAnimationFrame(loop);
  }

  function start(){
    grid = emptyGrid(); clearing = null;
    score = 0; lines = 0; level = 1; resets = 0; bag = []; nextType = null;
    scoreEl.textContent = 0; linesEl.textContent = 0; levelEl.textContent = 1; resetsEl.textContent = 0;
    spawn();
    running = true; paused = false; last = 0; dropAcc = 0;
    overlay.hidden = true;
    pauseBtn.disabled = false;
    setPauseUi(false);
    shareBtn.hidden = true;
    lbBtn.hidden = true;
    playMs = 0;
    well.classList.add("live");
    SFX.start();
    /* geser halaman supaya papan pas di tengah layar */
    var g = board.parentNode.parentNode.getBoundingClientRect();
    var gap = Math.max(84, (window.innerHeight - g.height) / 2);
    window.scrollTo({top:window.scrollY + g.top - gap, behavior:reduceMotion ? "auto" : "smooth"});
    requestAnimationFrame(loop);
  }

  var soundBtn = document.getElementById("soundBtn"), well = document.getElementById("well"), pauseLbl = document.getElementById("pauseLbl");
  function syncSound(){
    if (!soundBtn) return;
    soundBtn.setAttribute("aria-label", soundOn ? "Sound on" : "Sound off");
    soundBtn.setAttribute("title", soundOn ? "Sound on (M)" : "Sound off (M)");
    soundBtn.setAttribute("aria-pressed", soundOn ? "true" : "false");
  }
  function setPauseUi(on){
    pauseLbl.textContent = on ? "Resume" : "Pause";
    pauseBtn.querySelector("path").setAttribute("d", on ? "M8 5l11 7-11 7z" : "M8 5v14M16 5v14");
  }
  function toggleSound(){
    soundOn = !soundOn;
    try { localStorage.setItem("stack-sound", soundOn ? "on" : "off"); } catch (e) {}
    syncSound();
    if (soundOn) SFX.rotate();
  }
  if (soundBtn) soundBtn.addEventListener("click", toggleSound);
  syncSound();
  function setPaused(on){
    if (!running) return;
    paused = on;
    setPauseUi(on);
    shareBtn.hidden = !on;
    lbBtn.hidden = !on || score < 1;
    well.classList.toggle("live", !on);
    overlay.hidden = !on;
    if (on){
      ovTitle.textContent = "Paused";
      ovText.textContent = "Your board is waiting.";
      startBtn.textContent = "Resume";
    }
  }

  /* simpan skor sebagai gambar (tombol muncul saat game dijeda) */
  var shareBtn = document.getElementById("shareBtn");
  shareBtn.addEventListener("click", function(){
    if (!window.ZuanCard) return;
    window.ZuanCard.save({
      kind:"Stack", value:score, unit:"points",
      details:[lines + (lines === 1 ? " line" : " lines"), "level " + level, "best " + best],
      file:"zuan-stack-" + score
    });
  });

  /* kirim skor ke papan peringkat (muncul saat dijeda) */
  var lbBtn = document.getElementById("lbBtn"), playMs = 0;
  lbBtn.addEventListener("click", function(){
    if (window.ZuanLB) window.ZuanLB.open({board:"stack", score:score, seconds:Math.round(playMs / 1000)});
  });
  document.getElementById("lbOpenPlay").addEventListener("click", function(){
    if (running && !paused) setPaused(true);
    if (window.ZuanLB) window.ZuanLB.open(running && score > 0 ? {board:"stack", score:score, seconds:Math.round(playMs / 1000)} : null);
  });

  startBtn.addEventListener("click", function(){
    if (running && paused) setPaused(false);
    else start();
  });
  pauseBtn.addEventListener("click", function(){ setPaused(!paused); });
  document.addEventListener("visibilitychange", function(){ if (document.hidden && running && !paused) setPaused(true); });

  /* tombol keyboard hanya untuk game saat papannya terlihat; saat digulir menjauh, game otomatis pause */
  var inView = false;
  if ("IntersectionObserver" in window){
    new IntersectionObserver(function(entries){
      inView = entries[0].isIntersecting;
      if (!inView && running && !paused) setPaused(true);
    }, {threshold:0.2}).observe(board);
  } else {
    inView = true;
  }
  document.addEventListener("keydown", function(e){
    var t = e.target.tagName;
    if (t === "INPUT" || t === "TEXTAREA" || !inView) return;
    var dlgOpen = document.querySelector("dialog[open]");
    if (dlgOpen) return;
    var k = e.key;
    if (k === "m" || k === "M"){ toggleSound(); return; }
    if (!running) return;
    if (k === "p" || k === "P"){ setPaused(!paused); e.preventDefault(); return; }
    if (!canAct()) return;
    var handled = true;
    if (k === "ArrowLeft") move(-1);
    else if (k === "ArrowRight") move(1);
    else if (k === "ArrowDown") softDrop();
    else if (k === "ArrowUp" || k === "x" || k === "X") tryRotate(1);
    else if (k === "z" || k === "Z") tryRotate(-1);
    else if (k === " " || k === "Spacebar"){ if (!e.repeat) hardDrop(); }
    else handled = false;
    if (handled){ e.preventDefault(); draw(); }
  });

  /* tombol sentuh: tahan untuk mengulang gerakan */
  var ACTS = {left:function(){ move(-1); }, right:function(){ move(1); }, rotate:function(){ tryRotate(1); }, soft:softDrop, hard:hardDrop};
  document.querySelectorAll(".pad button").forEach(function(b){
    var act = b.getAttribute("data-act"), repeatT = 0, delayT = 0;
    function fire(){ if (canAct()){ ACTS[act](); draw(); } }
    function stop(){ clearTimeout(delayT); clearInterval(repeatT); }
    b.addEventListener("pointerdown", function(e){
      e.preventDefault();
      if (!running){ start(); return; }
      fire();
      if (act === "left" || act === "right" || act === "soft"){
        delayT = setTimeout(function(){ repeatT = setInterval(fire, 70); }, 180);
      }
    });
    b.addEventListener("pointerup", stop);
    b.addEventListener("pointerleave", stop);
    b.addEventListener("pointercancel", stop);
    b.addEventListener("click", function(e){ if (e.detail === 0) fire(); });
  });

  window.addEventListener("resize", resize);
  grid = emptyGrid();
  resize();
})();
