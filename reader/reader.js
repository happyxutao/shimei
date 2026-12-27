(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const body = document.body;
  const text = $('text');
  const input = $('file-input');
  const compact = matchMedia('(max-width: 760px), (max-aspect-ratio: 4/5)');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const sampleImages = ['c11-1', 'c6-11', 'scene8'];
  const plates = [
    'scene1', 'scene2', 'scene3', 'scene4', 'scene5', 'scene6', 'scene7', 'scene8',
    'c6-1', 'c6-2', 'c6-3', 'c6-4', 'c6-5', 'c6-6', 'c6-7', 'c6-8', 'c6-9', 'c6-10', 'c6-11', 'c6-12',
    'c8-1', 'c8-2', 'c8-3', 'c8-4', 'c9-1', 'c9-2', 'c9-3', 'c9-4',
    'c10-1', 'c10-2', 'c10-3', 'c10-4', 'c11-1', 'c11-2', 'c11-3', 'c11-4', 'taxi',
    'cover-online', 'c6-cover'
  ];
  const sample = `第一幕　渡口
雾从湖心漫上来时，渡口只剩一盏灯。守灯人把它从檐下摘下来，搁在售票窗里。
末班船走了有半个钟头了。缆绳在木桩上绕了两圈，湿漉漉的，偶尔被水托起来，轻轻叩一下岸。
他收好散在桌上的零钱，合上票夹，正要把窗子关严，听见一阵窸窸窣窣的响声。
没有风。窗外的芦苇一根也没动。
第二幕　纸船
窗台上有一只纸船，船底歪歪扭扭写着：请把灯放低一点。他蹲下来，才看见玻璃上贴着几枚小小的手印。
从这个高度望出去，栏杆刚好横在眼前。远处的湖面看不见了，灯在玻璃上的倒影却亮得有些刺眼。
他把灯提到码头尽头，试了几次，最后挂在系缆绳的铁环上。那一点暖黄便从栏杆底下漏了出去，在水面上铺成一条颤巍巍的小路。
他把纸船放在了路的这一头。
第三幕　早班船
第二天清早，第一班渡船靠岸了。舷窗里，一个孩子举着一盏橘子皮做的小灯，向他晃了两下。
守灯人也把灯晃了两下。
过跳板的时候，孩子踮起脚，把半个橘子搁在售票窗上。果瓣都还连在一起，白色的筋络一丝一丝剥得很干净。
船又开走了。他坐在矮凳上吃完那半个橘子。阳光从玻璃上的小手印里穿过来，一直照到他的膝盖。`;

  let book = null;
  let pageIndex = 0;
  let chapterIndex = -1;
  let selection = 0;
  let noticeTimer;
  let autoFrame = 0;
  let artwork = '';

  function notify(message, duration = 4200) {
    clearTimeout(noticeTimer);
    $('notice').textContent = message;
    if (message && duration) noticeTimer = setTimeout(() => notify(''), duration);
  }

  // Keep the original text in memory. Page boundaries cap layout work, not file size.
  const heading = /^(?:第[\s]*[〇零一二三四五六七八九十百千万两壹贰叁肆伍陆柒捌玖拾佰仟0-9０-９]+\s*[章回节卷部篇幕集]|chapter\s+(?:[0-9]+|[ivxlcdm]+)\b)/i;
  class FileProblem extends Error {}

  function decode(bytes) {
    let value;
    for (const encoding of ['utf-8', 'gb18030']) {
      try {
        value = new TextDecoder(encoding, { fatal: true }).decode(bytes);
        break;
      } catch { /* Try the other supported encoding. */ }
    }
    if (value === undefined || /[\x00-\x08\x0e-\x1a\x1c-\x1f]/.test(value)) {
      throw new FileProblem('无法识别文本，请另存为 UTF-8 或 GB18030 编码的 TXT。');
    }
    return value;
  }

  function indexBook(name, value, isSample = false) {
    const source = value.replace(/\r\n?/g, '\n');
    const chapters = [];
    const pages = [];
    let page, section;
    // Bound even a single unbroken line, never splitting a Unicode surrogate pair.
    for (const match of source.matchAll(/[^\n]{1,24000}/gu)) {
      const raw = match[0];
      const line = raw.trim();
      if (!line) continue;
      const start = match.index;
      const end = start + raw.length;
      const title = line.length <= 72 && (!start || source[start - 1] === '\n') && heading.test(line);
      if (!page || page.lines >= 500 || end - page.start > 24000) {
        page = { start, lines: 0, sections: [] };
        pages.push(page);
        section = null;
      }
      if (title || !chapters.length) {
        chapters.push({ title: title ? line : '全文', page: pages.length - 1 });
        section = null;
      }
      if (chapters.length > 4096 || pages.length > 1500) {
        throw new FileProblem('章节或行数过多，请拆分为较小的 TXT 再打开。');
      }
      if (!section) {
        section = { chapter: chapters.length - 1, start: title ? end : start, end };
        page.sections.push(section);
      }
      section.end = end;
      page.lines++;
    }
    if (!chapters.length) throw new FileProblem('文件里没有可读文字，请重新选择 TXT。');
    if (chapters.length > 1 && chapters[0].title === '全文') chapters[0].title = '开篇';
    return { name, source, chapters, pages, isSample };
  }

  function selectFile() {
    stopAuto();
    $('toc-dialog').close();
    input.value = '';
    input.click();
  }

  input.addEventListener('change', async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    const ticket = ++selection;
    stopAuto();
    try {
      if (!/\.txt$/i.test(file.name)) throw new FileProblem('请选择扩展名为 .txt 的文本文件。');
      if (file.size > 8 * 1024 * 1024) throw new FileProblem('文件超过 8 MiB，请拆分后重新选择。');
      notify('正在本机读取文本…', 0);
      const bytes = await file.arrayBuffer();
      if (ticket !== selection) return;
      const name = file.name.slice(0, -4).trim() || '本地文本';
      openBook(indexBook(name, decode(bytes)));
    } catch (error) {
      if (ticket === selection) {
        notify(error instanceof FileProblem ? error.message : '无法读取文件，请检查后重试。');
      }
    }
  });
  $('open-file').addEventListener('click', selectFile);
  $('change-file').addEventListener('click', selectFile);
  for (const id of ['sample', 'toc-sample']) {
    $(id).addEventListener('click', () => openBook(indexBook('雾灯', sample, true)));
  }

  function openBook(next) {
    ++selection;
    stopAuto();
    closeDrawers();
    notify('');
    book = next;
    chapterIndex = -1;
    $('cover').hidden = Boolean(book);
    $('reader').hidden = !book;
    body.classList.toggle('reading', Boolean(book));
    $('book-name').hidden = !book;
    $('book-name').textContent = book ? book.name : '';
    $('toc-name').textContent = book ? book.name : '还没有打开文本';
    $('change-file').textContent = book ? '换一本 TXT' : '打开本地 TXT';
    $('toc-sample').hidden = Boolean(book);
    $('home').hidden = !book;
    $('chapters').replaceChildren();
    if (book) {
      renderPage(0);
    } else {
      text.replaceChildren();
      $('chapter-name').textContent = '';
      clearArt();
      window.scrollTo(0, 0);
      $('open-file').focus({ preventScroll: true });
    }
  }
  for (const id of ['finish', 'home']) $(id).addEventListener('click', () => openBook(null));

  function renderPage(index, target = 0, focus = true) {
    pageIndex = index;
    const fragment = document.createDocumentFragment();
    for (const section of book.pages[index].sections) {
      const block = document.createElement('section');
      if (book.isSample) block.className = 'sample';
      const title = document.createElement('h2');
      title.tabIndex = -1;
      title.textContent = book.chapters[section.chapter].title;
      block.append(title);
      const content = book.source.slice(section.start, section.end);
      for (const line of content.split(/\n+/)) {
        if (!line.trim()) continue;
        const p = document.createElement('p');
        p.textContent = line.trim();
        block.append(p);
      }
      fragment.append(block);
    }
    text.replaceChildren(fragment);
    $('prev-page').hidden = index === 0;
    $('next-page').hidden = index === book.pages.length - 1;
    $('finish').hidden = !$('next-page').hidden;
    positionAt(target, focus);
  }

  function positionAt(index, focus = true) {
    const block = text.children[index];
    window.scrollTo(0, block.offsetTop - text.firstElementChild.offsetTop);
    if (focus) block.firstElementChild.focus({ preventScroll: true });
    updateReading();
  }

  function jumpTo(chapter) {
    const dest = book.chapters[chapter];
    if (!dest) return;
    stopAuto();
    $('toc-dialog').close();
    const target = book.pages[dest.page].sections.findIndex(section => section.chapter === chapter);
    if (pageIndex === dest.page) positionAt(target);
    else renderPage(dest.page, target);
  }

  $('previous').addEventListener('click', () => jumpTo(chapterIndex - 1));
  $('next').addEventListener('click', () => jumpTo(chapterIndex + 1));
  $('prev-page').addEventListener('click', () => renderPage(pageIndex - 1));
  $('next-page').addEventListener('click', () => renderPage(pageIndex + 1));

  function clearArt() {
    artwork = '';
    $('art').replaceChildren();
  }

  // Only bundled identifiers can reach src. A stale image must not replace a newer scene.
  function showArt(name) {
    if (artwork === name) return;
    artwork = name;
    const image = new Image();
    image.alt = '';
    image.decoding = 'async';
    image.onload = () => {
      if (artwork !== name) return;
      const previous = $('art').lastElementChild;
      $('art').replaceChildren(...(previous ? [previous, image] : [image]));
      // Paint the initial opacity before starting the crossfade.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        image.classList.add('live');
        if (previous) setTimeout(() => previous.remove(), 900);
      }));
    };
    image.onerror = () => {
      if (artwork === name && name !== 'c6-cover') showArt('c6-cover');
    };
    image.src = `./generated-images/${name}.webp`;
  }

  function atOffset(nodes, y) {
    let lo = 0, hi = nodes.length - 1;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (nodes[mid].offsetTop <= y) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  function scrollLimit() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  function updateReading() {
    if (!book) return;
    const lead = text.firstElementChild.offsetTop;
    const line = scrollY + lead + Math.min(118, (innerHeight - lead) * .25);
    const active = atOffset(text.children, line);
    const next = book.pages[pageIndex].sections[active].chapter;
    const limit = scrollLimit();
    const fraction = limit < 1 ? 1 : Math.min(1, Math.max(0, scrollY / limit));
    const progress = (pageIndex + fraction) / book.pages.length * 100;
    if (next !== chapterIndex) {
      chapterIndex = next;
      $('chapter-name').textContent = book.chapters[next].title;
      $('ordinal').textContent = String(next + 1).padStart(2, '0');
      $('previous').disabled = next === 0;
      $('next').disabled = next === book.chapters.length - 1;
      $('previous').hidden = $('next').hidden = book.chapters.length === 1;
      syncSound();
    }
    if (!body.classList.contains('plain') && $('stage').offsetWidth) {
      const plate = chapterIndex + pageIndex + Math.floor(Math.max(0, scrollY - text.children[active].offsetTop) / (innerHeight * 6));
      showArt(book.isSample ? sampleImages[chapterIndex] : plates[plate % plates.length]);
    }
    const rounded = Math.floor(progress);
    if ($('progress').value !== rounded || !$('percent').textContent) {
      $('progress').value = rounded;
      $('percent').textContent = `${rounded}%`;
    }
  }
  window.addEventListener('scroll', updateReading, { passive: true });
  window.addEventListener('resize', updateReading);

  // Native modal dialogs trap focus and restore it to the invoking button on close.
  const drawers = [$('toc-dialog'), $('settings-dialog')];
  function closeDrawers() {
    for (const drawer of drawers) if (drawer.open) drawer.close();
  }

  function buildDirectory() {
    if (!book) return;
    const list = $('chapters');
    if (!list.childElementCount) {
      const fragment = document.createDocumentFragment();
      book.chapters.forEach(({ title }, index) => {
        const button = document.createElement('button');
        button.textContent = title;
        button.addEventListener('click', () => jumpTo(index));
        fragment.append(button);
      });
      list.append(fragment);
    }
    list.querySelector('[aria-current]')?.removeAttribute('aria-current');
    list.children[chapterIndex].setAttribute('aria-current', 'true');
  }

  for (const key of ['toc', 'settings']) {
    const drawer = $(`${key}-dialog`);
    const trigger = $(`${key}-toggle`);
    trigger.addEventListener('click', () => {
      stopAuto();
      if (key === 'toc') buildDirectory();
      else updateAutoHint();
      drawer.showModal();
      trigger.setAttribute('aria-expanded', 'true');
      if (key === 'toc' && book) {
        $('chapters').children[chapterIndex].scrollIntoView({ block: 'nearest' });
      }
    });
    drawer.querySelector('.close').addEventListener('click', () => drawer.close());
    drawer.addEventListener('close', () => trigger.setAttribute('aria-expanded', 'false'));
    drawer.addEventListener('click', event => {
      if (event.target !== drawer) return;
      const rect = drawer.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right) drawer.close();
    });
  }

  // Hold the visible paragraph in place through changes of column, size or line height.
  function reflow(change) {
    if (!book) return change();
    const line = scrollY + text.firstElementChild.offsetTop;
    const block = text.children[atOffset(text.children, line)];
    const anchor = block.children[atOffset(block.children, line)];
    const part = (line - anchor.offsetTop) / Math.max(1, anchor.offsetHeight);
    change();
    const top = anchor.offsetTop + part * anchor.offsetHeight - text.firstElementChild.offsetTop;
    window.scrollTo(0, Math.max(0, top));
    updateReading();
  }

  for (const radio of document.querySelectorAll('input[type=radio]')) {
    radio.addEventListener('change', () => {
      if (radio.name === 'theme') body.classList.toggle('paper', radio.value === 'paper');
      else reflow(() => {
        body.classList.toggle('plain', radio.value === 'plain');
        if (radio.value === 'plain') clearArt();
      });
      updateAutoHint();
    });
  }

  function setSize() {
    const size = $('font-size').value;
    $('font-value').value = `${size} px`;
    body.style.setProperty('--size', `${size}px`);
  }
  let customSize = false;
  function defaultSize() {
    if (customSize) return;
    $('font-size').value = compact.matches ? 18 : 20;
    setSize();
  }
  defaultSize();
  compact.addEventListener('change', defaultSize);
  $('font-size').addEventListener('input', () => {
    customSize = true;
    reflow(setSize);
    updateAutoHint();
  });
  $('line-height').addEventListener('input', () => {
    const spacing = $('line-height').value;
    $('line-value').value = `${spacing} 倍`;
    reflow(() => body.style.setProperty('--spacing', spacing));
    updateAutoHint();
  });
  $('speed').addEventListener('input', () => {
    $('speed-value').value = `${$('speed').value} px/s`;
  });
  $('reduce-motion').checked = motion.matches;
  body.classList.toggle('reduced', motion.matches);
  $('reduce-motion').addEventListener('change', () => {
    body.classList.toggle('reduced', $('reduce-motion').checked);
  });

  function updateAutoHint() {
    const end = book && pageIndex === book.pages.length - 1 && scrollY >= scrollLimit() - 1;
    $('auto-toggle').disabled = !book || end;
    $('auto-hint').textContent = !book ? '打开文本或试读后可使用自动滚动。'
      : end ? '已到文末。向上滚动后可再次开启。' : '触碰页面、手动滚动或按 Esc 即可暂停。';
  }

  function stopAuto() {
    if (!autoFrame) return;
    cancelAnimationFrame(autoFrame);
    autoFrame = 0;
    $('pause').hidden = true;
  }

  $('auto-toggle').addEventListener('click', () => {
    $('settings-dialog').close();
    const speed = Number($('speed').value);
    let y = scrollY;
    let last = performance.now();
    $('pause').hidden = false;
    function advance(now) {
      if (!book || document.hidden || Math.abs(scrollY - y) > 2) return stopAuto();
      const limit = scrollLimit();
      if (y >= limit - .5) {
        if (pageIndex === book.pages.length - 1) return stopAuto();
        renderPage(pageIndex + 1, 0, false);
        y = 0;
      } else {
        y = Math.min(limit, y + speed * Math.max(0, Math.min(100, now - last)) / 1000);
        window.scrollTo(0, y);
      }
      last = now;
      autoFrame = requestAnimationFrame(advance);
    }
    autoFrame = requestAnimationFrame(advance);
  });
  $('pause').addEventListener('click', stopAuto);
  for (const event of ['pointerdown', 'touchstart', 'wheel']) {
    window.addEventListener(event, e => {
      if (!e.composedPath().includes($('pause'))) stopAuto();
    }, { passive: true });
  }
  window.addEventListener('keydown', stopAuto);
  window.addEventListener('blur', stopAuto);

  // Optional Web Audio: filtered wind, a slow swell and occasional distant calls.
  // Nothing is initialized until an explicit user gesture.
  const Audio = window.AudioContext || window.webkitAudioContext;
  const sound = $('sound-toggle');
  let ambience = null;
  sound.hidden = !Audio;

  function createWind(ctx) {
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    const noise = ctx.createBuffer(2, ctx.sampleRate * 5, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = noise.getChannelData(channel);
      for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1;
    }
    const wind = ctx.createBufferSource();
    wind.buffer = noise;
    wind.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = .52;
    wind.connect(filter).connect(master);
    const swell = ctx.createOscillator();
    const depth = ctx.createGain();
    swell.frequency.value = .095;
    depth.gain.value = 80;
    swell.connect(depth).connect(filter.frequency);
    swell.start();
    wind.start();
    return { ctx, master, filter };
  }

  function syncSound() {
    if (!ambience) return;
    const { ctx, master, filter } = ambience;
    const scene = book?.isSample ? chapterIndex : -1;
    filter.frequency.setTargetAtTime([530, 240, 680][scene] || 425, ctx.currentTime, .4);
    clearTimeout(ambience.timer);
    function call() {
      if (!ambience || ambience.ctx !== ctx || document.hidden) return;
      const note = ctx.createOscillator();
      const volume = ctx.createGain();
      const t = ctx.currentTime;
      const bird = scene === 2 || scene < 0;
      const pitch = bird ? 1320 + Math.random() * 450 : scene === 0 ? 165 : 440;
      const duration = bird ? .32 : 2.8;
      note.frequency.setValueAtTime(pitch, t);
      if (bird) note.frequency.exponentialRampToValueAtTime(pitch * 1.23, t + .19);
      volume.gain.setValueAtTime(0, t);
      volume.gain.linearRampToValueAtTime(bird ? .035 : .07, t + (bird ? .045 : .25));
      volume.gain.exponentialRampToValueAtTime(.0001, t + duration);
      note.connect(volume).connect(master);
      note.start();
      note.stop(t + duration);
      ambience.timer = setTimeout(call, 4400 + Math.random() * 6000);
    }
    ambience.timer = setTimeout(call, 1800);
  }

  function quiet() {
    if (!ambience) return;
    const { ctx, master, timer } = ambience;
    ambience = null;
    clearTimeout(timer);
    sound.setAttribute('aria-pressed', 'false');
    sound.title = '开启环境声音';
    master.gain.setTargetAtTime(0, ctx.currentTime, .05);
    setTimeout(() => ctx.close().catch(() => {}), 350);
  }

  sound.addEventListener('click', async () => {
    if (ambience) return quiet();
    let ctx;
    try {
      ctx = new Audio();
      ambience = createWind(ctx);
      await ctx.resume();
      if (ambience?.ctx !== ctx) return;
      ambience.master.gain.setTargetAtTime(.17, ctx.currentTime, .26);
      sound.setAttribute('aria-pressed', 'true');
      sound.title = '关闭环境声音';
      syncSound();
    } catch {
      if (ambience?.ctx === ctx && ambience) quiet();
      else if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
      notify('此浏览器无法播放环境声音。');
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stopAuto(); quiet(); }
  });
  window.addEventListener('pagehide', () => { stopAuto(); quiet(); });

  const full = $('fullscreen-toggle');
  const root = document.documentElement;
  if (document.fullscreenEnabled && root.requestFullscreen) {
    full.hidden = false;
    full.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await root.requestFullscreen();
      } catch { notify('此环境暂时无法切换全屏。'); }
    });
    document.addEventListener('fullscreenchange', () => {
      const active = Boolean(document.fullscreenElement);
      full.setAttribute('aria-pressed', String(active));
      full.title = active ? '退出全屏' : '进入全屏';
      full.setAttribute('aria-label', full.title);
    });
  }
})();
