(function(){
  /* tolak ditampilkan di dalam frame situs lain (clickjacking); GitHub Pages tidak bisa memasang header frame-ancestors */
  if (window.top !== window.self){
    document.documentElement.style.display = "none";
    try { window.top.location.replace(window.self.location.href); } catch (e) {}
    return;
  }
  document.documentElement.classList.add("js");

  /* sembunyikan foto profil kalau gagal dimuat (pengganti atribut onerror yang diblokir CSP) */
  var avatar = document.getElementById("avatar");
  if (avatar){
    var hideAvatar = function(){ avatar.style.display = "none"; };
    if (avatar.complete && avatar.naturalWidth === 0) hideAvatar();
    avatar.addEventListener("error", hideAvatar);
  }
  var USER = "ZuanCrisp";
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var LANG_COLORS = {
    "JavaScript":"#f1e05a","TypeScript":"#3178c6","Python":"#3572A5","C++":"#f34b7d","C":"#555555",
    "C#":"#178600","HTML":"#e34c26","CSS":"#563d7c","Java":"#b07219","Go":"#00ADD8","Rust":"#dea584",
    "Shell":"#89e051","PowerShell":"#012456","Kotlin":"#A97BFF","Swift":"#F05138","Dart":"#00B4AB",
    "Lua":"#000080","PHP":"#4F5D95","Ruby":"#701516","Vue":"#41b883","Jupyter Notebook":"#DA5B0B",
    "GDScript":"#355570","Batchfile":"#C1F12E","Objective-C":"#438eff","Assembly":"#6E4C13"
  };
  function langColor(name){ return LANG_COLORS[name] || "#9a9a9a"; }

  /* kartu skor 1200x630 yang bisa diunduh atau dibagikan; dipakai tes mengetik dan Stack */
  window.ZuanCard = {
    save: function(o){
      var W = 1200, H = 630, c = document.createElement("canvas");
      c.width = W; c.height = H;
      var x = c.getContext("2d");
      function draw(){
        var bg = x.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, "#0b0b0b"); bg.addColorStop(1, "#030303");
        x.fillStyle = bg; x.fillRect(0, 0, W, H);
        var glow = x.createRadialGradient(W * 0.82, H * 0.2, 10, W * 0.82, H * 0.2, 520);
        glow.addColorStop(0, "rgba(95,212,208,.28)"); glow.addColorStop(1, "rgba(95,212,208,0)");
        x.fillStyle = glow; x.fillRect(0, 0, W, H);
        var F = "'Plus Jakarta Sans', system-ui, sans-serif";
        x.fillStyle = "#fff"; x.font = "800 40px " + F; x.textBaseline = "alphabetic";
        x.fillText("/zuan", 72, 104);
        x.fillStyle = "#a3a3a3"; x.font = "600 30px " + F;
        x.fillText(o.kind, 72, 228);
        x.fillStyle = "#5fd4d0"; x.font = "700 190px " + F;
        var val = String(o.value);
        x.fillText(val, 64, 410);
        var vw = x.measureText(val).width;
        x.fillStyle = "#e6e6e6"; x.font = "600 40px " + F;
        x.fillText(o.unit, 64 + vw + 24, 410);
        x.fillStyle = "#cfcfcf"; x.font = "500 30px " + F;
        x.fillText(o.details.join("   ·   "), 72, 480);
        x.fillStyle = "#8a8a8a"; x.font = "600 26px " + F;
        x.fillText("zuancrisp.web.id", 72, 566);
        var d = new Date().toLocaleDateString("en-US", {day:"numeric", month:"short", year:"numeric"});
        x.textAlign = "right"; x.fillText(d, W - 72, 566); x.textAlign = "left";
        c.toBlob(function(blob){
          if (!blob) return;
          var name = o.file + ".png";
          var file = typeof File === "function" ? new File([blob], name, {type:"image/png"}) : null;
          var touch = window.matchMedia("(pointer: coarse)").matches;
          if (touch && file && navigator.canShare && navigator.canShare({files:[file]})){
            navigator.share({files:[file], title:o.kind + " on zuancrisp.web.id"}).catch(function(){});
            return;
          }
          var url = URL.createObjectURL(blob), a = document.createElement("a");
          a.href = url; a.download = name;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function(){ URL.revokeObjectURL(url); }, 4000);
        }, "image/png");
      }
      if (document.fonts && document.fonts.load){
        Promise.all([document.fonts.load("700 190px 'Plus Jakarta Sans'"), document.fonts.load("800 40px 'Plus Jakarta Sans'")]).then(draw, draw);
      } else draw();
    }
  };
  var grid = document.getElementById("repos");
  var allRepos = [];
  var sortMode = "recent";

  document.getElementById("year").textContent = new Date().getFullYear();

  /* menu jadi kapsul kaca saat halaman digulir */
  var nav = document.querySelector(".nav");
  function onScroll(){ nav.classList.toggle("scrolled", window.scrollY > 24); }
  window.addEventListener("scroll", onScroll, {passive:true});
  onScroll();

  /* salin alamat */
  var copyBtn = document.getElementById("copyBtn");
  copyBtn.addEventListener("click", function(){
    var text = "https://github.com/" + USER;
    function done(){
      copyBtn.setAttribute("aria-label", "Copied");
      copyBtn.style.opacity = 1;
      setTimeout(function(){ copyBtn.setAttribute("aria-label", "Copy GitHub address"); copyBtn.style.opacity = ""; }, 1600);
    }
    try {
      navigator.clipboard.writeText(text).then(done, function(){});
    } catch (e) {}
  });

  function showMessage(msg){
    grid.innerHTML = "";
    var box = document.createElement("div");
    box.className = "state";
    box.textContent = msg;
    grid.appendChild(box);
  }

  function fmtDate(iso){
    try { return new Date(iso).toLocaleDateString("en-US", {day:"numeric", month:"short", year:"numeric"}); }
    catch (e) { return ""; }
  }

  function card(r){
    var a = document.createElement("a");
    a.className = "repo";
    a.href = r.html_url;
    a.target = "_blank";
    a.rel = "noopener";

    var top = document.createElement("div");
    top.className = "top";
    var h = document.createElement("h3");
    h.textContent = r.name;
    var arrow = document.createElement("span");
    arrow.className = "arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";
    top.appendChild(h); top.appendChild(arrow);

    var p = document.createElement("p");
    p.textContent = r.description || "No description provided.";

    var m = document.createElement("div");
    m.className = "meta";
    if (r.language){
      var l = document.createElement("span");
      var d = document.createElement("i");
      d.className = "dot";
      d.style.background = langColor(r.language);
      l.appendChild(d);
      l.appendChild(document.createTextNode(r.language));
      m.appendChild(l);
    }
    var s = document.createElement("span");
    s.textContent = "★ " + r.stargazers_count;
    m.appendChild(s);
    if (r.pushed_at){
      var u = document.createElement("span");
      u.textContent = "Updated " + fmtDate(r.pushed_at);
      m.appendChild(u);
    }

    a.appendChild(top); a.appendChild(p); a.appendChild(m);
    return a;
  }

  function render(){
    var list = allRepos.slice();
    if (sortMode === "stars"){
      list.sort(function(a,b){ return (b.stargazers_count - a.stargazers_count) || (new Date(b.pushed_at) - new Date(a.pushed_at)); });
    } else if (sortMode === "az"){
      list.sort(function(a,b){ return a.name.localeCompare(b.name); });
    } else {
      list.sort(function(a,b){ return new Date(b.pushed_at) - new Date(a.pushed_at); });
    }
    list = list.slice(0, 9);
    if (!list.length){ showMessage("There are no public repositories to display yet."); return; }
    grid.innerHTML = "";
    list.forEach(function(r, i){
      var c = card(r);
      c.classList.add("reveal");
      c.style.setProperty("--d", (i % 3) * 0.08 + Math.floor(i / 3) * 0.06 + "s");
      grid.appendChild(c);
      observe(c);
    });
  }

  /* kartu muncul bertahap saat masuk layar */
  var io = ("IntersectionObserver" in window && !reduceMotion) ? new IntersectionObserver(function(entries){
    entries.forEach(function(e){ if (e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target); } });
  }, {threshold:0.12}) : null;
  function observe(el){ if (io) io.observe(el); else el.classList.add("in"); }

  /* sorotan kartu mengikuti kursor */
  grid.addEventListener("pointermove", function(e){
    var c = e.target.closest && e.target.closest(".repo");
    if (!c) return;
    var b = c.getBoundingClientRect();
    c.style.setProperty("--x", (e.clientX - b.left) + "px");
    c.style.setProperty("--y", (e.clientY - b.top) + "px");
  });

  /* pita tech stack dari bahasa repo */
  function renderStack(){
    var counts = {};
    allRepos.forEach(function(r){ if (r.language) counts[r.language] = (counts[r.language] || 0) + 1; });
    var langs = Object.keys(counts).sort(function(a,b){ return counts[b] - counts[a] || a.localeCompare(b); });
    if (!langs.length) return;
    var track = document.getElementById("stackTrack");
    function makeGroup(hidden){
      var g = document.createElement("div");
      g.className = "group";
      if (hidden) g.setAttribute("aria-hidden", "true");
      var n = 0;
      while (n < 12){
        langs.forEach(function(name){
          var p = document.createElement("span");
          p.className = "pill";
          var d = document.createElement("i");
          d.className = "dot";
          d.style.background = langColor(name);
          var sm = document.createElement("small");
          sm.textContent = counts[name] + (counts[name] === 1 ? " repo" : " repos");
          p.appendChild(d);
          p.appendChild(document.createTextNode(name));
          p.appendChild(sm);
          g.appendChild(p);
          n++;
        });
      }
      return g;
    }
    track.innerHTML = "";
    track.appendChild(makeGroup(null));
    track.appendChild(makeGroup(true));
    document.getElementById("stack").hidden = false;
  }

  /* efek interaktif hanya untuk mouse & bila animasi tidak dimatikan */
  if (finePointer && !reduceMotion){
    var hero = document.querySelector(".hero");
    var raf = 0, mx = 0, my = 0;
    hero.addEventListener("pointermove", function(e){
      var b = hero.getBoundingClientRect();
      mx = e.clientX - b.left; my = e.clientY - b.top;
      if (!raf) raf = requestAnimationFrame(function(){
        hero.style.setProperty("--mx", mx + "px");
        hero.style.setProperty("--my", my + "px");
        hero.classList.add("lit");
        raf = 0;
      });
    });
    hero.addEventListener("pointerleave", function(){ hero.classList.remove("lit"); });

    var btn = document.querySelector(".teal .btn");
    var teal = document.querySelector(".teal");
    teal.addEventListener("pointermove", function(e){
      var b = btn.getBoundingClientRect();
      var dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2);
      if (Math.abs(dx) < b.width && Math.abs(dy) < b.height * 2.2){
        btn.style.translate = (dx * 0.22) + "px " + (dy * 0.3) + "px";
      } else {
        btn.style.translate = "";
      }
    });
    teal.addEventListener("pointerleave", function(){ btn.style.translate = ""; });
  }

  /* tombol urutan */
  var buttons = document.querySelectorAll(".seg button");
  buttons.forEach(function(btn){
    btn.addEventListener("click", function(){
      sortMode = btn.getAttribute("data-sort");
      buttons.forEach(function(b){ b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
      if (allRepos.length) render();
    });
  });

  /* ---------- tes mengetik ---------- */
  var typing = (function(){
    var COMMON = ("the be to of and in that have it for not on with he as you do at this but his by from they we say her she or an " +
      "will my one all would there their what so up out if about who get which go me when make can like time no just him know take " +
      "people into year your good some could them see other than then now look only come its over think also back after use two how " +
      "our work first well way even new want because any these give day most us very find long down many where through still should " +
      "each life part place hand old point same high world feel while last never under might great house small number again home " +
      "little end along right without move kind name line turn open learn start show every ask play run keep help talk read write " +
      "change form light word near city tree food sea late hard real left sound side follow water list close idea body music color " +
      "stand sun question fish area mark dog horse bird problem room knew since ever piece told friend easy heard order red door sure " +
      "become top ship across today during short better best low hours black whole measure remember early reached river table plan " +
      "field story note voice paper street simple quiet travel window morning above below rest letter warm cold summer winter").split(" ");

    var stage = document.getElementById("ttStage"), panel = document.getElementById("ttPanel");
    var inner = document.getElementById("ttInner"), wordsBox = document.getElementById("ttWords");
    var caret = document.getElementById("ttCaret"), input = document.getElementById("ttInput");
    var timeEl = document.getElementById("ttTime"), liveEl = document.getElementById("ttWpm");
    /* kutipan asli dengan sumbernya; panjang dikelompokkan seperti Monkeytype: 0-100, 101-300, 301-600, 601+ */
    var QUOTES = [
      {t:"Simplicity is prerequisite for reliability.", by:"Edsger W. Dijkstra"},
      {t:"Talk is cheap. Show me the code.", by:"Linus Torvalds"},
      {t:"Programs must be written for people to read, and only incidentally for machines to execute.", by:"Harold Abelson and Gerald Jay Sussman, Structure and Interpretation of Computer Programs"},
      {t:"All the world's a stage, and all the men and women merely players.", by:"William Shakespeare, As You Like It"},
      {t:"The only way to do great work is to love what you do.", by:"Steve Jobs, Stanford commencement address (2005)"},
      {t:"Any fool can write code that a computer can understand. Good programmers write code that humans can understand.", by:"Martin Fowler, Refactoring"},
      {t:"We should forget about small efficiencies, say about 97% of the time: premature optimization is the root of all evil.", by:"Donald Knuth, Structured Programming with go to Statements (1974)"},
      {t:"It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.", by:"Jane Austen, Pride and Prejudice"},
      {t:"Two roads diverged in a yellow wood, and sorry I could not travel both and be one traveler, long I stood and looked down one as far as I could to where it bent in the undergrowth.", by:"Robert Frost, The Road Not Taken"},
      {t:"I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach, and not, when I came to die, discover that I had not lived.", by:"Henry David Thoreau, Walden"},
      {t:"It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness, it was the epoch of belief, it was the epoch of incredulity, it was the season of Light, it was the season of Darkness, it was the spring of hope, it was the winter of despair, we had everything before us, we had nothing before us, we were all going direct to Heaven, we were all going direct the other way.", by:"Charles Dickens, A Tale of Two Cities"},
      {t:"Four score and seven years ago our fathers brought forth on this continent, a new nation, conceived in Liberty, and dedicated to the proposition that all men are created equal. Now we are engaged in a great civil war, testing whether that nation, or any nation so conceived and so dedicated, can long endure. We are met on a great battle-field of that war. We have come to dedicate a portion of that field, as a final resting place for those who here gave their lives that that nation might live. It is altogether fitting and proper that we should do this.", by:"Abraham Lincoln, Gettysburg Address (1863), opening"},
      {t:"When in the Course of human events, it becomes necessary for one people to dissolve the political bands which have connected them with another, and to assume among the powers of the earth, the separate and equal station to which the Laws of Nature and of Nature's God entitle them, a decent respect to the opinions of mankind requires that they should declare the causes which impel them to the separation. We hold these truths to be self-evident, that all men are created equal, that they are endowed by their Creator with certain unalienable Rights, that among these are Life, Liberty and the pursuit of Happiness.", by:"United States Declaration of Independence (1776)"},
      {t:"But, in a larger sense, we can not dedicate, we can not consecrate, we can not hallow this ground. The brave men, living and dead, who struggled here, have consecrated it, far above our poor power to add or detract. The world will little note, nor long remember what we say here, but it can never forget what they did here. It is for us the living, rather, to be dedicated here to the unfinished work which they who fought here have thus far so nobly advanced. It is rather for us to be here dedicated to the great task remaining before us, that from these honored dead we take increased devotion to that cause for which they gave the last full measure of devotion, that we here highly resolve that these dead shall not have died in vain, that this nation, under God, shall have a new birth of freedom, and that government of the people, by the people, for the people, shall not perish from the earth.", by:"Abraham Lincoln, Gettysburg Address (1863), closing"}
    ];
    var GROUPS = {short:[0,100], medium:[101,300], long:[301,600], thicc:[601,99999]};
    var OPTS = {
      time:  [["15","15"],["30","30"],["60","60"],["120","120"]],
      words: [["10","10"],["25","25"],["50","50"],["100","100"]],
      quote: [["all","all"],["short","short"],["medium","medium"],["long","long"],["thicc","thicc"]]
    };

    var result = document.getElementById("ttResult");
    var repoNote = document.getElementById("ttRepoNote"), optsEl = document.getElementById("ttOpts");

    var mode = "time", opt = {time:"30", words:"25", quote:"all"};
    var flags = {punct:false, nums:false, repos:false}, repoWords = [], quote = null;
    var words = [], typed = [], wi = 0, shift = 0;
    var started = false, done = false, t0 = 0, timer = 0, endAt = 0;
    var keys = 0, wrongKeys = 0, samples = [], errBySec = [];

    function rnd(n){ return Math.floor(Math.random() * n); }
    function cap(w){ return w.charAt(0).toUpperCase() + w.slice(1); }
    var sentenceStart = true;
    function makeWord(prev){
      var src = flags.repos && repoWords.length ? repoWords : COMMON;
      var w = src[rnd(src.length)];
      if (w === prev && src.length > 1) w = src[(src.indexOf(w) + 1) % src.length];
      if (flags.nums && Math.random() < 0.15) w = String(rnd(Math.random() < 0.5 ? 100 : 10000));
      if (flags.punct){
        if (sentenceStart) w = cap(w);
        sentenceStart = false;
        var r = Math.random();
        if (r < 0.10) w += ",";
        else if (r < 0.16){ w += "."; sentenceStart = true; }
        else if (r < 0.18){ w += "?"; sentenceStart = true; }
        else if (r < 0.20){ w += "!"; sentenceStart = true; }
        else if (r < 0.22) w += ";";
        else if (r < 0.24) w += ":";
        else if (r < 0.26) w = "\"" + w + "\"";
        else if (r < 0.27) w = "(" + w + ")";
        else if (r < 0.28) w = "-";
      }
      return w;
    }
    function addWords(n){
      for (var i = 0; i < n; i++){
        words.push(makeWord(words[words.length - 1]));
        inner.appendChild(wordEl(words.length - 1));
      }
    }
    function pickQuote(){
      var g = GROUPS[opt.quote], pool = QUOTES.filter(function(q){ return !g || (q.t.length >= g[0] && q.t.length <= g[1]); });
      var q = pool[rnd(pool.length)];
      if (pool.length > 1 && quote && q === quote) q = pool[(pool.indexOf(q) + 1) % pool.length];
      return q;
    }
    function isTimed(){ return mode === "time"; }
    function total(){ return mode === "words" ? parseInt(opt.words, 10) : words.length; }
    function showProgress(){
      if (isTimed()) return;
      timeEl.textContent = Math.min(wi, total()) + "/" + total();
    }
    function wordEl(i){
      var el = document.createElement("span");
      el.className = "tt-word";
      paint(el, i);
      return el;
    }
    function paint(el, i){
      var w = words[i], t = typed[i] || "";
      el.textContent = "";
      for (var k = 0; k < Math.max(w.length, t.length); k++){
        var s = document.createElement("span");
        s.className = "tt-l";
        if (k < w.length){
          s.textContent = w[k];
          if (k < t.length) s.classList.add(t[k] === w[k] ? "ok" : "bad");
        } else {
          s.textContent = t[k];
          s.classList.add("extra");
        }
        el.appendChild(s);
      }
      el.classList.toggle("err", i < wi && t !== w);
    }

    function placeCaret(){
      var wEl = inner.children[wi];
      if (!wEl) return;
      var line = parseFloat(getComputedStyle(wordsBox).lineHeight);
      var row = Math.round(wEl.offsetTop / line);
      var want = Math.max(0, row - 1) * line;
      if (want !== shift){ shift = want; inner.style.transform = "translateY(" + (-shift) + "px)"; }
      var letters = wEl.children, n = (typed[wi] || "").length, x, y;
      if (n < letters.length){ x = letters[n].offsetLeft; y = letters[n].offsetTop; }
      else { var last = letters[letters.length - 1]; x = last.offsetLeft + last.offsetWidth; y = last.offsetTop; }
      var ch = caret.offsetHeight;
      caret.style.transform = "translate(" + (x - 1) + "px," + (y - shift + (line - ch) / 2) + "px)";
    }

    function reset(sameText){
      clearInterval(timer);
      started = false; done = false; wi = 0; shift = 0; typed = [""];
      keys = 0; wrongKeys = 0; samples = []; errBySec = [];
      var keep = sameText ? words.slice() : null;
      words = []; inner.textContent = ""; inner.style.transform = "";
      if (keep){
        words = keep;
        words.forEach(function(w, i){ inner.appendChild(wordEl(i)); });
      } else if (mode === "quote"){
        quote = pickQuote();
        words = quote.t.split(" ");
        words.forEach(function(w, i){ inner.appendChild(wordEl(i)); });
      } else {
        sentenceStart = true;
        addWords(mode === "words" ? parseInt(opt.words, 10) : 90);
      }
      input.value = "";
      timeEl.textContent = isTimed() ? opt.time : "0/" + total();
      liveEl.textContent = "0";
      stage.classList.remove("running");
      stage.hidden = false;
      result.hidden = true;
      requestAnimationFrame(placeCaret);
    }

    function correctChars(){
      var c = 0;
      for (var i = 0; i < wi; i++) if (typed[i] === words[i]) c += words[i].length + 1;
      var cur = typed[wi] || "";
      if (words[wi].indexOf(cur) === 0) c += cur.length;
      return c;
    }
    function elapsed(){
      var e = ((endAt || performance.now()) - t0) / 1000;
      return isTimed() ? Math.min(parseInt(opt.time, 10), e) : e;
    }

    function start(){
      started = true;
      endAt = 0;
      t0 = performance.now();
      stage.classList.add("running");
      timer = setInterval(tick, 100);
    }
    function tick(){
      var el = elapsed(), dur = parseInt(opt.time, 10);
      if (isTimed()) timeEl.textContent = Math.max(0, Math.ceil(dur - el));
      if (el >= 1) liveEl.textContent = Math.round(correctChars() / 5 / (el / 60));
      while (samples.length < Math.floor(el)){
        var s = samples.length + 1;
        samples.push(Math.round(correctChars() / 5 / (s / 60)));
      }
      if (isTimed() && el >= dur) finish();
    }

    function setTyped(v){
      var old = typed[wi] || "", w = words[wi];
      v = v.slice(0, w.length + 8);
      if (v.length > old.length && v.indexOf(old) === 0){
        for (var k = old.length; k < v.length; k++){
          keys++;
          if (v[k] !== w[k]){ wrongKeys++; mark(); }
        }
      }
      typed[wi] = v;
      paint(inner.children[wi], wi);
    }
    function mark(){ var s = Math.floor(elapsed()); errBySec[s] = (errBySec[s] || 0) + 1; }
    function nextWord(){
      keys++;
      if (typed[wi] !== words[wi]){ wrongKeys++; mark(); }
      wi++;
      typed[wi] = "";
      paint(inner.children[wi - 1], wi - 1);
      if (isTimed() && words.length - wi < 40) addWords(40);
      showProgress();
    }
    /* mode words/quote selesai saat kata terakhir benar, atau spasi setelah kata terakhir */
    function lastWordDone(){
      if (isTimed()) return false;
      if (wi >= words.length) return true;
      return wi === words.length - 1 && typed[wi] === words[wi];
    }

    input.addEventListener("input", function(){
      if (done){ input.value = ""; return; }
      var v = input.value;
      if (!started){
        v = v.replace(/^ +/, "");
        if (!v){ input.value = ""; return; }
        start();
      }
      var parts = v.split(" ");
      for (var p = 0; p < parts.length - 1; p++){
        if (parts[p] === "" && !(typed[wi] || "")) continue;
        setTyped(parts[p]);
        if (!isTimed() && wi === words.length - 1){ keys++; if (typed[wi] !== words[wi]){ wrongKeys++; mark(); } finish(); return; }
        nextWord();
      }
      setTyped(parts[parts.length - 1]);
      input.value = typed[wi];
      if (lastWordDone()){ finish(); return; }
      placeCaret();
    });

    input.addEventListener("keydown", function(e){
      if (e.key === "Escape"){ e.preventDefault(); reset(false); return; }
      if (e.key === "Enter"){ e.preventDefault(); return; }
      if (e.key === "Backspace" && !done && input.value === "" && wi > 0 && typed[wi - 1] !== words[wi - 1]){
        e.preventDefault();
        typed.length = wi;
        wi--;
        input.value = typed[wi];
        paint(inner.children[wi], wi);
        placeCaret();
      }
    });

    function setFocused(on){ panel.classList.toggle("focused", on); }
    input.addEventListener("focus", function(){ setFocused(true); });
    input.addEventListener("blur", function(){ setFocused(false); });
    stage.addEventListener("click", function(){ if (!done) input.focus(); });
    window.addEventListener("resize", function(){ if (!stage.hidden) placeCaret(); });

    function finish(){
      done = true;
      clearInterval(timer);
      endAt = performance.now();
      var secs = Math.max(elapsed(), 0.5), mins = secs / 60;
      while (samples.length < Math.ceil(secs)){
        var s = samples.length + 1;
        samples.push(Math.round(correctChars() / 5 / (Math.min(s, secs) / 60)));
      }
      var net = Math.round(correctChars() / 5 / mins);
      var raw = Math.round(keys / 5 / mins);
      var acc = keys ? Math.round((keys - wrongKeys) / keys * 100) : 0;

      var ok = 0, bad = 0, extra = 0, missed = 0;
      for (var i = 0; i <= wi; i++){
        var w = words[i], t = typed[i] || "";
        for (var k = 0; k < Math.max(w.length, t.length); k++){
          if (k >= w.length) extra++;
          else if (k >= t.length){ if (i < wi) missed++; }
          else if (t[k] === w[k]) ok++;
          else bad++;
        }
      }

      document.getElementById("ttResWpm").textContent = net;
      document.getElementById("ttAcc").textContent = acc + "%";
      document.getElementById("ttRaw").textContent = raw;
      document.getElementById("ttChars").textContent = ok + " / " + bad + " / " + extra + " / " + missed;
      var label = mode + " " + opt[mode] + (mode !== "quote" && flags.punct ? " @" : "") + (mode !== "quote" && flags.nums ? " #" : "") + (mode !== "quote" && flags.repos ? " repos" : "");
      document.getElementById("ttLen").textContent = label;
      document.getElementById("ttDur").textContent = (Math.round(secs * 10) / 10) + "s";
      var by = document.getElementById("ttQuoteBy");
      by.hidden = mode !== "quote";
      if (mode === "quote"){
        by.textContent = "Quote from ";
        var b = document.createElement("b");
        b.textContent = quote.by;
        by.appendChild(b);
      }
      drawChart(secs);
      lastResult = {net:net, acc:acc, raw:raw, label:label, secs:Math.round(secs)};
      var fair = mode === "time" && !flags.punct && !flags.nums && !flags.repos && ["15", "30", "60"].indexOf(opt.time) >= 0 && net > 0;
      lastResult.board = fair ? "typing-" + opt.time : null;
      document.getElementById("ttSubmit").hidden = !fair;

      var bestEl = document.getElementById("ttBest"), key = "tt-best:" + label.replace(/ /g, ":"), best = 0;
      try { best = parseInt(localStorage.getItem(key), 10) || 0; } catch (e) {}
      bestEl.classList.remove("new");
      if (net > best && net > 0){
        try { localStorage.setItem(key, net); } catch (e) {}
        bestEl.textContent = best ? "New personal best on this device (previous: " + best + " wpm)." : "First result saved as your best on this device.";
        bestEl.classList.add("new");
      } else {
        bestEl.textContent = "Your best on this device for this setting: " + best + " wpm.";
      }

      input.blur();
      stage.hidden = true;
      result.hidden = false;
      document.getElementById("ttNext").focus({preventScroll:true});
    }

    function drawChart(secs){
      var svg = document.getElementById("ttChart"), W = 600, H = 170, L = 34, R = 10, T = 12, B = 26;
      var data = samples.length ? samples : [0];
      var max = Math.max(10, Math.ceil(Math.max.apply(null, data) / 10) * 10);
      function x(i){ return L + (data.length === 1 ? 0 : i / (data.length - 1)) * (W - L - R); }
      function y(v){ return T + (1 - v / max) * (H - T - B); }
      var pts = data.map(function(v, i){ return x(i).toFixed(1) + "," + y(v).toFixed(1); });
      var ns = "http://www.w3.org/2000/svg";
      svg.textContent = "";
      function add(tag, attrs, text){
        var n = document.createElementNS(ns, tag);
        for (var a in attrs) n.setAttribute(a, attrs[a]);
        if (text !== undefined) n.textContent = text;
        svg.appendChild(n);
        return n;
      }
      add("line", {x1:L, x2:W - R, y1:y(0), y2:y(0), stroke:"#2a2a2a"});
      add("line", {x1:L, x2:W - R, y1:y(max), y2:y(max), stroke:"#1c1c1c"});
      add("text", {x:L - 8, y:y(max) + 4, "text-anchor":"end"}, max);
      add("text", {x:L - 8, y:y(0) + 4, "text-anchor":"end"}, 0);
      add("text", {x:L, y:H - 6}, "1s");
      add("text", {x:W - R, y:H - 6, "text-anchor":"end"}, Math.ceil(secs) + "s");
      add("path", {d:"M" + x(0) + "," + y(0) + " L" + pts.join(" L") + " L" + x(data.length - 1) + "," + y(0) + " Z", fill:"rgba(95,212,208,.10)"});
      add("polyline", {points:pts.join(" "), fill:"none", stroke:"#5fd4d0", "stroke-width":2.5, "stroke-linejoin":"round", "stroke-linecap":"round"});
      for (var s = 0; s < data.length; s++){
        if (errBySec[s]) add("circle", {cx:x(s), cy:y(data[s]), r:3.5, fill:"#ff6b6b"}, undefined);
      }
    }

    var flagBtns = document.querySelectorAll("[data-ttflag]");
    function syncFlags(){
      flagBtns.forEach(function(b){
        var f = b.getAttribute("data-ttflag");
        b.setAttribute("aria-pressed", flags[f] ? "true" : "false");
        /* quote memakai teks aslinya, jadi opsi tambahan dimatikan di mode quote */
        b.disabled = mode === "quote" || (f === "repos" && repoWords.length < 3);
      });
    }
    function slide(seg){
      var pill = seg.querySelector(".tt-pill"), b = seg.querySelector('button[aria-pressed="true"]');
      if (!pill || !b) return;
      pill.style.width = b.offsetWidth + "px";
      pill.style.transform = "translateX(" + b.offsetLeft + "px)";
    }
    function slideAll(){ document.querySelectorAll(".tt-seg[data-slide]").forEach(slide); }
    function renderOpts(){
      optsEl.querySelectorAll("button").forEach(function(b){ b.remove(); });
      OPTS[mode].forEach(function(o){
        var b = document.createElement("button");
        b.type = "button";
        b.textContent = o[1];
        b.setAttribute("aria-pressed", opt[mode] === o[0] ? "true" : "false");
        b.addEventListener("click", function(){
          opt[mode] = o[0];
          renderOpts();
          reset(false); input.focus();
        });
        optsEl.appendChild(b);
      });
      slideAll();
      optsEl.setAttribute("aria-label", mode === "time" ? "Test length in seconds" : mode === "words" ? "Number of words" : "Quote length");
    }
    flagBtns.forEach(function(b){
      b.addEventListener("click", function(){
        var f = b.getAttribute("data-ttflag");
        flags[f] = !flags[f];
        syncFlags();
        reset(false); input.focus();
      });
    });
    document.querySelectorAll("[data-ttmode]").forEach(function(b){
      b.addEventListener("click", function(){
        mode = b.getAttribute("data-ttmode");
        document.querySelectorAll("[data-ttmode]").forEach(function(o){ o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
        renderOpts(); syncFlags();
        reset(false); input.focus();
      });
    });
    renderOpts(); syncFlags();
    /* posisi awal tanpa animasi, lalu aktifkan luncuran; ukur ulang setelah font selesai dimuat */
    requestAnimationFrame(function(){
      slideAll();
      requestAnimationFrame(function(){ document.querySelectorAll(".tt-seg[data-slide]").forEach(function(s){ s.classList.add("ready"); }); });
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(slideAll);
    window.addEventListener("resize", slideAll);
    document.getElementById("ttNext").addEventListener("click", function(){ reset(false); input.focus(); });
    document.getElementById("ttRetry").addEventListener("click", function(){ reset(true); input.focus(); });
    var lastResult = null;
    document.getElementById("ttSubmit").addEventListener("click", function(){
      if (lastResult && lastResult.board) window.ZuanLB.open({board:lastResult.board, score:lastResult.net, accuracy:lastResult.acc});
    });
    document.getElementById("ttShare").addEventListener("click", function(){
      if (!lastResult) return;
      window.ZuanCard.save({
        kind:"Typing test", value:lastResult.net, unit:"wpm",
        details:[lastResult.acc + "% accuracy", lastResult.raw + " raw", lastResult.label, lastResult.secs + "s"],
        file:"zuan-typing-" + lastResult.net + "wpm"
      });
    });

    reset(false);

    return {
      repos: function(list){
        repoWords = list.map(function(r){ return r.name; });
        if (repoWords.length < 3){ repoNote.textContent = "Not enough public repos yet for the repo names option."; return; }
        syncFlags();
        repoNote.hidden = true;
      },
      reposFailed: function(){ repoNote.textContent = "Repo names could not be loaded right now, so that option is off."; }
    };
  })();

  /* ---------- aktivitas GitHub terbaru ---------- */
  var actList = document.getElementById("actList");
  var ACT_ICONS = {
    push:"M12 19V5M6 11l6-6 6 6", create:"M12 5v14M5 12h14", star:"M12 4l2.5 5.2 5.5.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.5-.8z",
    fork:"M7 4v6a4 4 0 0 0 4 4h2a4 4 0 0 0 4-4V4M12 14v6", release:"M4 12l8-8h7v7l-8 8zM15 8h.01", pr:"M6 8.5v7M18 10v5.5M18 10a4 4 0 0 0-4-4h-3M13 3.5 10.5 6 13 8.5M6 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM6 15.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM18 15.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z", issue:"M12 8v5M12 16h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", other:"M5 12h14"
  };
  function ago(iso){
    var s = Math.max(1, Math.round((Date.now() - new Date(iso)) / 1000));
    if (s < 60) return s + "s ago";
    var m = Math.round(s / 60); if (m < 60) return m + "m ago";
    var h = Math.round(m / 60); if (h < 24) return h + "h ago";
    var d = Math.round(h / 24); if (d < 30) return d + "d ago";
    return fmtDate(iso);
  }
  function describe(ev){
    var repo = ev.repo && ev.repo.name ? ev.repo.name : "", short = repo.indexOf(USER + "/") === 0 ? repo.slice(USER.length + 1) : repo;
    var p = ev.payload || {}, url = "https://github.com/" + repo;
    switch (ev.type){
      case "PushEvent":
        var n = p.size || (p.commits ? p.commits.length : 0) || 1;
        var msg = p.commits && p.commits.length ? p.commits[p.commits.length - 1].message.split("\n")[0] : "";
        return {icon:"push", text:["Pushed " + n + (n === 1 ? " commit to " : " commits to "), short], sub:msg, url:url};
      case "CreateEvent":
        if (p.ref_type === "repository") return {icon:"create", text:["Created repository ", short], sub:p.description || "", url:url};
        return {icon:"create", text:["Created " + p.ref_type + " " + (p.ref || "") + " in ", short], url:url};
      case "WatchEvent": return {icon:"star", text:["Starred ", repo], url:url};
      case "ForkEvent": return {icon:"fork", text:["Forked ", repo], url:p.forkee && p.forkee.html_url ? p.forkee.html_url : url};
      case "ReleaseEvent": return {icon:"release", text:["Published release " + (p.release && (p.release.name || p.release.tag_name) || "") + " of ", short], url:p.release && p.release.html_url || url};
      case "PullRequestEvent": return {icon:"pr", text:[(p.action === "closed" && p.pull_request && p.pull_request.merged ? "Merged" : cap(p.action || "updated")) + " a pull request in ", short], sub:p.pull_request && p.pull_request.title || "", url:p.pull_request && p.pull_request.html_url || url};
      case "IssuesEvent": return {icon:"issue", text:[cap(p.action || "updated") + " an issue in ", short], sub:p.issue && p.issue.title || "", url:p.issue && p.issue.html_url || url};
      case "PublicEvent": return {icon:"create", text:["Made public ", short], url:url};
      default: return null;
    }
  }
  function cap(w){ return w.charAt(0).toUpperCase() + w.slice(1); }
  function actIcon(name){
    var ns = "http://www.w3.org/2000/svg", sv = document.createElementNS(ns, "svg"), pth = document.createElementNS(ns, "path");
    sv.setAttribute("viewBox", "0 0 24 24"); sv.setAttribute("aria-hidden", "true");
    pth.setAttribute("d", ACT_ICONS[name] || ACT_ICONS.other); sv.appendChild(pth);
    return sv;
  }
  function actMessage(text, withLink){
    actList.textContent = "";
    var li = document.createElement("li");
    li.className = "act-empty";
    li.textContent = text + " ";
    if (withLink){
      var a = document.createElement("a");
      a.href = "https://github.com/" + USER; a.target = "_blank"; a.rel = "noopener"; a.textContent = "See it on GitHub";
      li.appendChild(a);
    }
    actList.appendChild(li);
  }
  fetch("https://api.github.com/users/" + USER + "/events/public?per_page=40")
    .then(function(r){ if (!r.ok) throw 0; return r.json(); })
    .then(function(events){
      var items = [];
      events.forEach(function(ev){ var d = describe(ev); if (d && items.length < 7){ d.at = ev.created_at; items.push(d); } });
      if (!items.length){ actMessage("No public activity in the last few weeks.", true); return; }
      actList.textContent = "";
      items.forEach(function(it){
        var li = document.createElement("li"), a = document.createElement("a");
        a.className = "act-row"; a.href = it.url; a.target = "_blank"; a.rel = "noopener";
        var ic = document.createElement("span"); ic.className = "act-ico"; ic.appendChild(actIcon(it.icon));
        var tx = document.createElement("span"); tx.className = "act-text";
        tx.appendChild(document.createTextNode(it.text[0]));
        var b = document.createElement("b"); b.textContent = it.text[1]; tx.appendChild(b);
        if (it.sub){ var sm = document.createElement("small"); sm.textContent = it.sub; tx.appendChild(sm); }
        var tm = document.createElement("time"); tm.className = "act-time"; tm.dateTime = it.at; tm.textContent = ago(it.at); tm.title = new Date(it.at).toLocaleString("en-US");
        a.appendChild(ic); a.appendChild(tx); a.appendChild(tm);
        li.appendChild(a); actList.appendChild(li);
      });
    })
    .catch(function(){ actMessage("Recent activity could not be loaded right now.", true); });

  /* profil */
  fetch("https://api.github.com/users/" + USER)
    .then(function(r){ if (!r.ok) throw 0; return r.json(); })
    .then(function(u){
      if (u.name) document.getElementById("name").textContent = u.name.split(" ")[0];
      if (u.bio)  document.getElementById("bio").textContent = u.bio;
      var st = document.getElementById("stats");
      st.textContent = u.public_repos + (u.public_repos === 1 ? " public repository · " : " public repositories · ") + u.followers + (u.followers === 1 ? " follower" : " followers");
      st.hidden = false;
    })
    .catch(function(){});

  /* ---------- semua repo: jendela pencarian ---------- */
  var rawRepos = [], reposState = "loading", dlgFilter = "all";
  var dlg = document.getElementById("repoDlg"), dlgQ = document.getElementById("dlgQ");
  var dlgList = document.getElementById("dlgList"), dlgMeta = document.getElementById("dlgMeta");

  function highlight(el, text, q){
    var i = q ? text.toLowerCase().indexOf(q) : -1;
    if (i < 0){ el.appendChild(document.createTextNode(text)); return; }
    el.appendChild(document.createTextNode(text.slice(0, i)));
    var m = document.createElement("mark");
    m.textContent = text.slice(i, i + q.length);
    el.appendChild(m);
    el.appendChild(document.createTextNode(text.slice(i + q.length)));
  }
  function dlgRow(r, q){
    var li = document.createElement("li"), a = document.createElement("a");
    a.className = "dlg-row";
    a.href = r.html_url;
    a.target = "_blank";
    a.rel = "noopener";
    var name = document.createElement("div");
    name.className = "dlg-name";
    var nm = document.createElement("span");
    highlight(nm, r.name, q);
    name.appendChild(nm);
    if (r.fork){ var bf = document.createElement("span"); bf.className = "dlg-badge"; bf.textContent = "fork"; name.appendChild(bf); }
    if (r.archived){ var ba = document.createElement("span"); ba.className = "dlg-badge"; ba.textContent = "archived"; name.appendChild(ba); }
    a.appendChild(name);
    if (r.description){
      var d = document.createElement("p");
      d.className = "dlg-desc";
      d.textContent = r.description;
      a.appendChild(d);
    }
    var m = document.createElement("div");
    m.className = "meta";
    if (r.language){
      var l = document.createElement("span"), dot = document.createElement("i");
      dot.className = "dot";
      dot.style.background = langColor(r.language);
      l.appendChild(dot);
      l.appendChild(document.createTextNode(r.language));
      m.appendChild(l);
    }
    var s = document.createElement("span");
    s.textContent = "★ " + r.stargazers_count;
    m.appendChild(s);
    if (r.pushed_at){ var u = document.createElement("span"); u.textContent = "Updated " + fmtDate(r.pushed_at); m.appendChild(u); }
    a.appendChild(m);
    li.appendChild(a);
    return li;
  }
  function emptyRow(text, withLink){
    var li = document.createElement("li");
    li.className = "dlg-empty";
    li.textContent = text + " ";
    if (withLink){
      var a = document.createElement("a");
      a.href = "https://github.com/" + USER + "?tab=repositories";
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "Open the list on GitHub";
      li.appendChild(a);
    }
    return li;
  }
  function renderDlg(){
    dlgList.textContent = "";
    if (reposState === "loading"){ dlgMeta.textContent = "Loading repositories from GitHub."; return; }
    if (reposState === "error"){
      dlgMeta.textContent = "";
      dlgList.appendChild(emptyRow("Repositories could not be loaded right now.", true));
      return;
    }
    var q = dlgQ.value.trim().toLowerCase();
    var list = rawRepos.filter(function(r){
      if (dlgFilter === "own" && r.fork) return false;
      if (dlgFilter === "fork" && !r.fork) return false;
      if (!q) return true;
      return (r.name + " " + (r.description || "") + " " + (r.language || "") + " " + (r.topics || []).join(" ")).toLowerCase().indexOf(q) >= 0;
    }).sort(function(a, b){ return new Date(b.pushed_at) - new Date(a.pushed_at); });
    var scope = dlgFilter === "own" ? "own" : dlgFilter === "fork" ? "forked" : "";
    dlgMeta.textContent = list.length + " of " + rawRepos.length + " repositories" + (scope ? " (" + scope + " only)" : "") + (q ? " matching \"" + dlgQ.value.trim() + "\"" : "");
    if (!list.length){ dlgList.appendChild(emptyRow(q ? "No repositories match \"" + dlgQ.value.trim() + "\"." : "No repositories in this filter.", false)); return; }
    list.forEach(function(r){ dlgList.appendChild(dlgRow(r, q)); });
  }
  function openDlg(){
    renderDlg();
    if (typeof dlg.showModal === "function"){ if (!dlg.open) dlg.showModal(); }
    else dlg.setAttribute("open", "");
    document.documentElement.style.overflow = "hidden";
    dlgQ.focus();
  }
  function closeDlg(){ if (typeof dlg.close === "function") dlg.close(); else { dlg.removeAttribute("open"); document.documentElement.style.overflow = ""; } }
  dlg.addEventListener("close", function(){ document.documentElement.style.overflow = ""; });
  dlg.addEventListener("click", function(e){ if (e.target === dlg) closeDlg(); });
  document.getElementById("dlgClose").addEventListener("click", closeDlg);
  document.getElementById("openSearch").addEventListener("click", openDlg);
  document.getElementById("openAll").addEventListener("click", openDlg);
  dlgQ.addEventListener("input", renderDlg);
  document.querySelectorAll(".dlg-filter button").forEach(function(b){
    b.addEventListener("click", function(){
      dlgFilter = b.getAttribute("data-f");
      document.querySelectorAll(".dlg-filter button").forEach(function(o){ o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
      renderDlg();
    });
  });
  /* tekan "/" di mana saja (kecuali saat mengetik) untuk membuka pencarian */
  document.addEventListener("keydown", function(e){
    var t = e.target.tagName;
    if (e.key === "/" && t !== "INPUT" && t !== "TEXTAREA" && !e.target.isContentEditable && !dlg.open){
      e.preventDefault();
      openDlg();
    }
  });

  /* ---------- papan peringkat (Cloudflare Worker di /api/scores) ---------- */
  window.ZuanLB = (function(){
    var d = document.getElementById("lbDlg"), list = document.getElementById("lbList"), form = document.getElementById("lbForm");
    var nameIn = document.getElementById("lbName"), msg = document.getElementById("lbMsg"), your = document.getElementById("lbYour"), send = document.getElementById("lbSend");
    var board = "stack", pending = null, lastMine = null;
    var UNIT = {"stack":"points", "typing-15":"wpm", "typing-30":"wpm", "typing-60":"wpm"};
    var TITLE = {"stack":"Stack", "typing-15":"Typing 15s", "typing-30":"Typing 30s", "typing-60":"Typing 60s"};
    try { nameIn.value = localStorage.getItem("lb-name") || ""; } catch (e) {}
    function setBoard(b){
      board = b;
      d.querySelectorAll("[data-board]").forEach(function(x){ x.setAttribute("aria-pressed", x.getAttribute("data-board") === b ? "true" : "false"); });
      load();
    }
    function row(text){ var li = document.createElement("li"); li.className = "lb-empty"; li.textContent = text; return li; }
    function show(top){
      list.textContent = "";
      if (!top.length){ list.appendChild(row("No scores on this board yet. Be the first.")); return; }
      top.forEach(function(e, i){
        var li = document.createElement("li");
        if (lastMine && lastMine.board === board && lastMine.rank === i + 1) li.className = "me";
        var rk = document.createElement("span"); rk.className = "rk"; rk.textContent = (i + 1) + ".";
        var nm = document.createElement("span"); nm.className = "nm"; nm.textContent = e.name;
        var sc = document.createElement("span"); sc.className = "sc"; sc.textContent = e.score;
        var un = document.createElement("small"); un.textContent = UNIT[board]; sc.appendChild(un);
        li.appendChild(rk); li.appendChild(nm); li.appendChild(sc);
        list.appendChild(li);
      });
    }
    function load(){
      list.textContent = "";
      list.appendChild(row("Loading the " + TITLE[board] + " board."));
      fetch("/api/scores?board=" + board)
        .then(function(r){ if (r.status === 404) throw "offline"; if (!r.ok) throw "error"; return r.json(); })
        .then(function(data){ show(data.top || []); })
        .catch(function(e){
          list.textContent = "";
          list.appendChild(row(e === "offline" ? "The leaderboard is not live yet. Check back soon." : "The leaderboard could not be loaded right now."));
        });
    }
    var ERRORS = {
      bad_name:"Use 2 to 16 letters, numbers, spaces, dots, dashes or underscores.",
      slow_down:"One submission per minute. Try again shortly.",
      implausible:"This score looks off, so it was not saved.",
      bad_score:"This score is outside the allowed range.",
      forbidden:"Scores can only be sent from zuancrisp.web.id."
    };
    form.addEventListener("submit", function(e){
      e.preventDefault();
      if (!pending) return;
      var name = nameIn.value.trim();
      if (!nameIn.checkValidity()){ msg.className = "lb-msg err"; msg.textContent = ERRORS.bad_name; nameIn.focus(); return; }
      try { localStorage.setItem("lb-name", name); } catch (err) {}
      send.disabled = true; msg.className = "lb-msg"; msg.textContent = "Sending.";
      var body = {board:pending.board, name:name, score:pending.score};
      if (pending.seconds != null) body.seconds = pending.seconds;
      if (pending.accuracy != null) body.accuracy = pending.accuracy;
      fetch("/api/scores", {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(body)})
        .then(function(r){ return r.json().catch(function(){ return {error: r.status === 404 ? "offline" : "error"}; }).then(function(j){ j.status = r.status; return j; }); })
        .then(function(j){
          send.disabled = false;
          if (j.ok){
            lastMine = {board:pending.board, rank:j.rank};
            msg.className = "lb-msg";
            msg.textContent = j.rank ? "Saved. You are number " + j.rank + " on " + TITLE[pending.board] + "." : "Saved, but it did not reach the top 10 this time.";
            pending = null; form.hidden = true;
            setBoard(lastMine.board);
            return;
          }
          msg.className = "lb-msg err";
          msg.textContent = j.error === "offline" ? "The leaderboard is not live yet, so the score was not sent." : (ERRORS[j.error] || "The score could not be sent right now.");
        })
        .catch(function(){ send.disabled = false; msg.className = "lb-msg err"; msg.textContent = "The score could not be sent right now."; });
    });
    d.querySelectorAll("[data-board]").forEach(function(b){ b.addEventListener("click", function(){ setBoard(b.getAttribute("data-board")); }); });
    document.getElementById("lbClose").addEventListener("click", function(){ d.close(); });
    d.addEventListener("click", function(e){ if (e.target === d) d.close(); });
    d.addEventListener("close", function(){ document.documentElement.style.overflow = ""; });
    function open(sub){
      ["repoDlg", "cmdDlg"].forEach(function(id){ var o = document.getElementById(id); if (o && o.open) o.close(); });
      pending = sub || null;
      msg.textContent = ""; msg.className = "lb-msg";
      form.hidden = !pending;
      if (pending){
        your.textContent = "Your score on " + TITLE[pending.board] + ": ";
        var b = document.createElement("b"); b.textContent = pending.score + " " + UNIT[pending.board]; your.appendChild(b);
      }
      if (typeof d.showModal === "function"){ if (!d.open) d.showModal(); } else d.setAttribute("open", "");
      document.documentElement.style.overflow = "hidden";
      setBoard(pending ? pending.board : board);
      (pending ? nameIn : d.querySelector('[data-board][aria-pressed="true"]')).focus();
    }
    return {open:open};
  })();

  /* ---------- command palette (Ctrl+K) ---------- */
  var cmdDlg = document.getElementById("cmdDlg"), cmdQ = document.getElementById("cmdQ"), cmdList = document.getElementById("cmdList");
  var cmdItems = [], cmdSel = 0;
  var ICONS = {
    go:"M5 12h14M13 6l6 6-6 6", type:"M3 7h18v10H3zM7 11h1M11 11h1M15 11h1M8 14h8", play:"M4 6h6v6H4zM10 12h6v6h-6zM14 6h6v6h-6z",
    search:"M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.6-3.6", gh:"M7 17L17 7M9 7h8v8", repo:"M5 4h11l3 3v13H5zM9 9h6M9 13h6"
  };
  function scrollToId(id){ var el = document.getElementById(id); if (el) el.scrollIntoView({behavior:reduceMotion ? "auto" : "smooth"}); }
  var COMMANDS = [
    {sec:"Go to", label:"Projects", icon:"go", keys:"projects recent work repos", run:function(){ scrollToId("projects"); }},
    {sec:"Go to", label:"Typing test", icon:"go", keys:"typing wpm keyboard", run:function(){ scrollToId("typing"); }},
    {sec:"Go to", label:"Play", icon:"go", keys:"play game stack blocks", run:function(){ scrollToId("play"); }},
    {sec:"Go to", label:"Contact", icon:"go", keys:"contact github connect", run:function(){ scrollToId("contact"); }},
    {sec:"Actions", label:"Start a typing test", icon:"type", keys:"typing start test wpm", run:function(){ scrollToId("typing"); setTimeout(function(){ document.getElementById("ttCover").click(); }, reduceMotion ? 0 : 450); }},
    {sec:"Actions", label:"Play Stack", icon:"play", keys:"game stack play blocks start", run:function(){ scrollToId("play"); setTimeout(function(){ var b = document.getElementById("startBtn"); if (b && !document.getElementById("overlay").hidden) b.click(); }, reduceMotion ? 0 : 450); }},
    {sec:"Actions", label:"Search all repositories", icon:"search", keys:"search repositories repos find all", hint:"/", run:function(){ openDlg(); }},
    {sec:"Actions", label:"Open leaderboard", icon:"play", keys:"leaderboard scores top rank high", run:function(){ window.ZuanLB.open(); }},
    {sec:"Actions", label:"Open GitHub profile", icon:"gh", keys:"github profile open", hint:"new tab", run:function(){ window.open("https://github.com/" + USER, "_blank", "noopener"); }}
  ];
  function svgIcon(name){
    var ns = "http://www.w3.org/2000/svg", sv = document.createElementNS(ns, "svg"), pth = document.createElementNS(ns, "path");
    sv.setAttribute("viewBox", "0 0 24 24"); sv.setAttribute("aria-hidden", "true");
    pth.setAttribute("d", ICONS[name]); sv.appendChild(pth);
    return sv;
  }
  function renderCmd(){
    var q = cmdQ.value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
    /* cocok kalau setiap kata yang diketik ada, urutan bebas */
    function hit(text){ text = text.toLowerCase(); return words.every(function(w){ return text.indexOf(w) >= 0; }); }
    cmdItems = COMMANDS.filter(function(c){ return !q || hit(c.label + " " + c.keys); });
    /* nama perintah yang paling mirip dengan ketikan ditaruh paling atas */
    if (q){
      var rank = function(c){ var l = c.label.toLowerCase(); return l === q ? 3 : l.indexOf(q) >= 0 ? 2 : hit(l) ? 1 : 0; };
      cmdItems = cmdItems.map(function(c, i){ return {c:c, r:rank(c), i:i}; })
        .sort(function(a, b){ return b.r - a.r || a.i - b.i; })
        .map(function(x){ return x.c; });
    }
    if (q && rawRepos.length){
      rawRepos.filter(function(r){ return hit(r.name + " " + (r.description || "") + " " + (r.language || "")); }).slice(0, 6).forEach(function(r){
        cmdItems.push({sec:"Repositories", label:r.name, icon:"repo", hint:r.language || "", run:function(){ window.open(r.html_url, "_blank", "noopener"); }});
      });
    }
    cmdList.textContent = "";
    cmdSel = Math.min(cmdSel, Math.max(0, cmdItems.length - 1));
    if (!cmdItems.length){
      var none = document.createElement("li");
      none.className = "cmd-none";
      none.textContent = "Nothing matches \"" + cmdQ.value.trim() + "\".";
      cmdList.appendChild(none);
      cmdQ.removeAttribute("aria-activedescendant");
      return;
    }
    var lastSec = "";
    cmdItems.forEach(function(c, i){
      if (c.sec !== lastSec){
        var h = document.createElement("li");
        h.className = "cmd-sec"; h.setAttribute("role", "presentation"); h.textContent = c.sec;
        cmdList.appendChild(h); lastSec = c.sec;
      }
      var li = document.createElement("li");
      li.className = "cmd-item"; li.id = "cmd-" + i; li.setAttribute("role", "option");
      li.setAttribute("aria-selected", i === cmdSel ? "true" : "false");
      var ic = document.createElement("span"); ic.className = "ci"; ic.appendChild(svgIcon(c.icon));
      li.appendChild(ic);
      li.appendChild(document.createTextNode(c.label));
      if (c.hint){ var sm = document.createElement("small"); sm.textContent = c.hint; li.appendChild(sm); }
      li.addEventListener("mousemove", function(){ if (cmdSel !== i){ cmdSel = i; markSel(); } });
      li.addEventListener("click", function(){ runCmd(i); });
      cmdList.appendChild(li);
    });
    markSel();
  }
  function markSel(){
    cmdList.querySelectorAll(".cmd-item").forEach(function(li){ li.setAttribute("aria-selected", li.id === "cmd-" + cmdSel ? "true" : "false"); });
    var cur = document.getElementById("cmd-" + cmdSel);
    if (cur){ cmdQ.setAttribute("aria-activedescendant", cur.id); cur.scrollIntoView({block:"nearest"}); }
  }
  function runCmd(i){
    var c = cmdItems[i];
    if (!c) return;
    cmdDlg.close();
    c.run();
  }
  function openCmd(){
    if (dlg.open) dlg.close();
    cmdQ.value = ""; cmdSel = 0; renderCmd();
    if (typeof cmdDlg.showModal === "function"){ if (!cmdDlg.open) cmdDlg.showModal(); } else cmdDlg.setAttribute("open", "");
    document.documentElement.style.overflow = "hidden";
    cmdQ.focus();
  }
  cmdDlg.addEventListener("close", function(){ document.documentElement.style.overflow = ""; });
  cmdDlg.addEventListener("click", function(e){ if (e.target === cmdDlg) cmdDlg.close(); });
  document.getElementById("openCmd").addEventListener("click", openCmd);
  cmdQ.addEventListener("input", function(){ cmdSel = 0; renderCmd(); });
  cmdQ.addEventListener("keydown", function(e){
    if (e.key === "ArrowDown"){ e.preventDefault(); if (cmdItems.length){ cmdSel = (cmdSel + 1) % cmdItems.length; markSel(); } }
    else if (e.key === "ArrowUp"){ e.preventDefault(); if (cmdItems.length){ cmdSel = (cmdSel - 1 + cmdItems.length) % cmdItems.length; markSel(); } }
    else if (e.key === "Enter"){ e.preventDefault(); runCmd(cmdSel); }
  });
  document.addEventListener("keydown", function(e){
    if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")){
      e.preventDefault();
      if (cmdDlg.open) cmdDlg.close(); else openCmd();
    }
  });

  /* repo: ambil semua halaman (100 per halaman, maks. 5 halaman) */
  function fetchRepos(page, acc){
    return fetch("https://api.github.com/users/" + USER + "/repos?per_page=100&sort=pushed&page=" + page)
      .then(function(r){ if (!r.ok) throw 0; return r.json(); })
      .then(function(list){
        acc = acc.concat(list);
        return list.length === 100 && page < 5 ? fetchRepos(page + 1, acc) : acc;
      });
  }
  fetchRepos(1, [])
    .then(function(list){
      rawRepos = list.filter(function(r){ return r.name.toLowerCase() !== USER.toLowerCase(); });
      allRepos = rawRepos.filter(function(r){ return !r.fork && !r.archived; });
      reposState = "ok";
      document.getElementById("allCount").textContent = "(" + rawRepos.length + ")";
      render();
      renderStack();
      typing.repos(allRepos);
      if (dlg.open) renderDlg();
    })
    .catch(function(){
      reposState = "error";
      if (dlg.open) renderDlg();
      typing.reposFailed();
      showMessage("Projects could not be loaded at the moment. Please visit GitHub to view them.");
    });
})();
