const ACCESS_KEY_HASH = '5cae49b1fea5b5b969cdc931b8338968940c92309aa2339360cdd5c77be4a4ff';
const SESSION_FLAG = 'codex_video_access_granted_v1';

let courseData = null;
let currentDeckIdx = 0;
let currentSlide = 1;
let currentPortfolioIdx = 0;
let currentSkillIdx = 0;
let currentMuseMode = '全部';
let currentMuseCat = '全部';
let currentFileExtFilter = '全部';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function encodePath(relPath) {
  return relPath
    .replaceAll('\\', '/')
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

async function sha256Hex(text) {
  const buf = new TextEncoder().encode(text.trim());
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function showToast(msg) {
  const toast = $('#toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.add('hidden'), 2200);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('已複製到剪貼簿');
  } catch {
    showToast('複製失敗，請手動選取');
  }
}

function openLightbox(src, title) {
  $('#lightbox-img').src = src;
  $('#lightbox-img').alt = title;
  $('#lightbox-title').textContent = title;
  $('#lightbox-download').href = src;
  $('#lightbox').classList.remove('hidden');
}

function closeLightbox() {
  $('#lightbox').classList.add('hidden');
  $('#lightbox-img').src = '';
}

/* 門禁驗證流程 */
async function initAuth() {
  const gate = $('#auth-gate');
  const shell = $('#app-shell');

  if (sessionStorage.getItem(SESSION_FLAG) === '1') {
    gate.classList.add('hidden');
    shell.classList.remove('hidden');
    await loadCourseData();
    return;
  }

  $('#auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $('#access-key-input').value;
    const errEl = $('#auth-error');
    const hashed = await sha256Hex(input);
    if (hashed === ACCESS_KEY_HASH) {
      sessionStorage.setItem(SESSION_FLAG, '1');
      errEl.textContent = '';
      gate.classList.add('hidden');
      shell.classList.remove('hidden');
      await loadCourseData();
    } else {
      errEl.textContent = '存取金鑰驗證失敗，請重新確認後再試。';
      $('#access-key-input').select();
    }
  });
}

async function loadCourseData() {
  if (courseData) return;
  const res = await fetch('data/course_data.json');
  courseData = await res.json();
  renderAll();
}

function renderAll() {
  renderOverview();
  renderSlidesModule();
  renderPortfolioModule();
  renderSkillsAndMuse();
  renderMusePrompts();
  renderCreativeAndFiles();
}

function createMediaCard(file, portrait = false) {
  const url = encodePath(file.path);
  const card = document.createElement('div');
  card.className = 'media-card';
  card.innerHTML = `
    <img class="media-thumb ${portrait ? 'portrait' : ''}" loading="lazy" src="${url}" alt="${escapeHtml(file.name)}" />
    <div class="media-body">
      <div class="media-title">${escapeHtml(file.name)}</div>
      <div class="media-actions">
        <span class="file-meta">${file.size_mb} MB</span>
        <a class="btn btn-outline btn-sm" href="${url}" download>⬇ 下載</a>
      </div>
    </div>
  `;
  card.querySelector('.media-thumb').addEventListener('click', () => openLightbox(url, file.name));
  return card;
}

function createVideoCard(file) {
  const url = encodePath(file.path);
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = `
    <video controls preload="metadata" src="${url}"></video>
    <h4>${escapeHtml(file.name)}</h4>
    <div class="media-actions">
      <span class="file-meta">${file.size_mb} MB</span>
      <a class="btn btn-outline btn-sm" href="${url}" download>⬇ 下載 MP4</a>
    </div>
  `;
  return card;
}

/* 1. 課程總覽 */
function renderOverview() {
  $('#stat-slides').textContent = courseData.stats.slides;
  $('#stat-portfolios').textContent = courseData.stats.portfolios;
  $('#stat-videos').textContent = courseData.stats.videos;
  $('#stat-prompts').textContent = courseData.muse_prompts.length;
  $('#stat-files').textContent = courseData.stats.files;

  $('#personalization-box').textContent = courseData.personalization_prompt;
  $('#copy-personalization-btn').onclick = () => copyText(courseData.personalization_prompt);

  const workflowText = courseData.workflow_lines.join('\n');
  $('#workflow-preview').textContent = workflowText;
  $('#copy-workflow-btn').onclick = () => copyText(workflowText);

  const posterSummary = $('#poster-summary');
  posterSummary.innerHTML = `
    <ul class="bullet-list">
      ${courseData.poster_lines.slice(1).map((l) => `<li>${escapeHtml(l)}</li>`).join('')}
    </ul>
  `;

  const postersGrid = $('#posters-grid');
  postersGrid.innerHTML = '';
  courseData.posters.forEach((f) => postersGrid.appendChild(createMediaCard(f)));
}

/* 2. 簡報投影片瀏覽器 */
function renderSlidesModule() {
  const switcher = $('#deck-switcher');
  switcher.innerHTML = '';
  courseData.decks.forEach((deck, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn ${idx === currentDeckIdx ? 'btn-primary' : 'btn-outline'}`;
    btn.textContent = `${deck.title} (${deck.count}頁)`;
    btn.addEventListener('click', () => {
      currentDeckIdx = idx;
      currentSlide = 1;
      $$('#deck-switcher button').forEach((b, i) => {
        b.classList.toggle('btn-primary', i === idx);
        b.classList.toggle('btn-outline', i !== idx);
      });
      renderDeckThumbs();
    });
    switcher.appendChild(btn);
  });

  const updateStage = () => {
    const deck = courseData.decks[currentDeckIdx];
    const numStr = String(currentSlide).padStart(2, '0');
    const url = encodePath(`slides_img/${deck.id}/slide_${numStr}.webp`);
    const img = $('#slide-main-img');
    img.src = url;
    img.alt = `${deck.title} 第 ${currentSlide} 頁`;
    $('#slide-counter').textContent = `${deck.title} · ${currentSlide} / ${deck.count}`;
    $('#slide-caption').textContent = deck.captions[currentSlide - 1] || `第 ${currentSlide} 頁`;
    $('#slide-jump-input').max = deck.count;
    $('#slide-jump-input').value = currentSlide;

    $$('#slide-thumbs .thumb-item').forEach((el, i) => {
      el.classList.toggle('active', i + 1 === currentSlide);
    });
  };

  const renderDeckThumbs = () => {
    const deck = courseData.decks[currentDeckIdx];
    const thumbs = $('#slide-thumbs');
    thumbs.innerHTML = '';
    for (let i = 1; i <= deck.count; i++) {
      const numStr = String(i).padStart(2, '0');
      const url = encodePath(`slides_img/${deck.id}/slide_${numStr}.webp`);
      const item = document.createElement('div');
      item.className = `thumb-item ${i === currentSlide ? 'active' : ''}`;
      item.innerHTML = `<img loading="lazy" src="${url}" alt="第 ${i} 頁" /><span class="thumb-num">${i}</span>`;
      item.addEventListener('click', () => {
        currentSlide = i;
        updateStage();
      });
      thumbs.appendChild(item);
    }
    updateStage();
  };

  $('#slide-prev').onclick = () => {
    const count = courseData.decks[currentDeckIdx].count;
    currentSlide = currentSlide > 1 ? currentSlide - 1 : count;
    updateStage();
  };

  $('#slide-next').onclick = () => {
    const count = courseData.decks[currentDeckIdx].count;
    currentSlide = currentSlide < count ? currentSlide + 1 : 1;
    updateStage();
  };

  $('#slide-jump-btn').onclick = () => {
    const count = courseData.decks[currentDeckIdx].count;
    const val = Math.max(1, Math.min(count, Number($('#slide-jump-input').value) || 1));
    currentSlide = val;
    updateStage();
  };

  $('#slide-main-img').onclick = () => {
    const deck = courseData.decks[currentDeckIdx];
    openLightbox($('#slide-main-img').src, `${deck.title} - 第 ${currentSlide} 頁`);
  };

  document.addEventListener('keydown', (e) => {
    if (!$('#tab-slides').classList.contains('active')) return;
    if (e.key === 'ArrowLeft') $('#slide-prev').click();
    if (e.key === 'ArrowRight') $('#slide-next').click();
  });

  const pptxBox = $('#pptx-downloads');
  pptxBox.innerHTML = '';
  courseData.files
    .filter((f) => f.ext === '.pptx' || f.ext === '.pdf')
    .forEach((f) => {
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <span class="card-tag">${f.ext.replace('.', '').toUpperCase()} 簡報講義</span>
        <h4>${escapeHtml(f.name)}</h4>
        <div class="media-actions">
          <span class="file-meta">${f.folder} · ${f.size_mb} MB</span>
          <a class="btn btn-primary btn-sm" href="${encodePath(f.path)}" download>⬇ 下載</a>
        </div>
      `;
      pptxBox.appendChild(card);
    });

  renderDeckThumbs();
}

/* 3. 作品集與製程透視 */
function renderPortfolioModule() {
  const switcher = $('#portfolio-switcher');
  switcher.innerHTML = '';
  courseData.portfolios.forEach((p, idx) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `filter-chip ${idx === currentPortfolioIdx ? 'active' : ''}`;
    chip.textContent = `${p.id} (${p.file_count}檔)`;
    chip.addEventListener('click', () => {
      currentPortfolioIdx = idx;
      $$('#portfolio-switcher .filter-chip').forEach((c, i) => c.classList.toggle('active', i === idx));
      renderPortfolioDetail();
    });
    switcher.appendChild(chip);
  });
  renderPortfolioDetail();
}

function renderPortfolioDetail() {
  const p = courseData.portfolios[currentPortfolioIdx];
  const container = $('#portfolio-detail');
  container.innerHTML = '';

  // Final videos + audio summary
  const heroCard = document.createElement('div');
  heroCard.className = 'card';
  const mainVid = p.final_videos[0];
  heroCard.innerHTML = `
    <span class="card-tag gold">${escapeHtml(p.id)} 實戰成品</span>
    <h3 style="margin:8px 0 14px;">${escapeHtml(p.title)}</h3>
    <div class="portfolio-hero">
      <div>
        ${mainVid
          ? `<video controls preload="metadata" src="${encodePath(mainVid.path)}"></video>
             <div class="media-actions" style="margin-top:8px;">
               <span class="file-meta">${escapeHtml(mainVid.name)} (${mainVid.size_mb} MB)</span>
               <a class="btn btn-primary btn-sm" href="${encodePath(mainVid.path)}" download>⬇ 下載成片</a>
             </div>`
          : '<div class="prompt-box">本專案主要展示圖生影片分段素材與剪輯腳本，請檢視下方分段短片與提示詞。</div>'
        }
      </div>
      <div>
        <h4>📦 本組專案製程統計</h4>
        <ul class="bullet-list">
          <li><strong>最終成品影片：</strong>${p.final_videos.length} 支</li>
          <li><strong>原始素材圖 (source)：</strong>${p.source_imgs.length} 張</li>
          <li><strong>AI 換臉 / 擴圖 (new)：</strong>${p.new_imgs.length} 張</li>
          <li><strong>Veo 分段影片 (V1–Vn)：</strong>${p.clip_videos.length} 支</li>
          <li><strong>提示詞 / 旁白 / 字幕腳本：</strong>${p.docs.length} 份</li>
        </ul>
        ${p.final_videos.length > 1 ? `
          <div style="margin-top:12px;">
            <div class="file-meta" style="margin-bottom:6px;">其他版本成片下載：</div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              ${p.final_videos.slice(1).map((v) =>
                `<a class="btn btn-outline btn-sm" href="${encodePath(v.path)}" download>⬇ ${escapeHtml(v.name)} (${v.size_mb} MB)</a>`
              ).join('')}
            </div>
          </div>` : ''
        }
        ${p.audios.map((a) => `
          <div style="margin-top:12px;">
            <div class="file-meta">🎵 背景配樂：${escapeHtml(a.name)} (${a.size_mb} MB)</div>
            <audio controls src="${encodePath(a.path)}"></audio>
          </div>
        `).join('')}
      </div>
    </div>
  `;
  container.appendChild(heroCard);

  // Source vs New comparison
  if (p.source_imgs.length || p.new_imgs.length) {
    const title = document.createElement('h3');
    title.className = 'section-title';
    title.textContent = '🪄 原圖（source）vs AI 換臉生成圖（new）對比';
    container.appendChild(title);

    const grid = document.createElement('div');
    grid.className = 'grid-3';

    const maxLen = Math.max(p.source_imgs.length, p.new_imgs.length);
    if (p.source_imgs.length && p.new_imgs.length) {
      // Match numbered pairs where possible
      const newNonRef = p.new_imgs;
      const srcNonRef = p.source_imgs.filter((s) => !s.name.includes('聰賢') && !s.name.includes('主角'));
      const refImgs = p.source_imgs.filter((s) => s.name.includes('聰賢') || s.name.includes('主角'));

      const count = Math.max(srcNonRef.length, newNonRef.length);
      for (let i = 0; i < count; i++) {
        const sImg = srcNonRef[i];
        const nImg = newNonRef[i];
        const pair = document.createElement('div');
        pair.className = 'compare-pair';
        pair.innerHTML = `
          <div class="compare-images">
            ${sImg ? `<div class="compare-slot"><img loading="lazy" src="${encodePath(sImg.path)}" alt="${escapeHtml(sImg.name)}" /><span class="compare-label">原圖：${escapeHtml(sImg.name)}</span></div>` : ''}
            ${nImg ? `<div class="compare-slot"><img loading="lazy" src="${encodePath(nImg.path)}" alt="${escapeHtml(nImg.name)}" /><span class="compare-label">AI 生成：${escapeHtml(nImg.name)}</span></div>` : ''}
          </div>
        `;
        pair.querySelectorAll('img').forEach((imgEl) => {
          imgEl.addEventListener('click', () => openLightbox(imgEl.src, imgEl.alt));
        });
        grid.appendChild(pair);
      }
      refImgs.forEach((r) => grid.appendChild(createMediaCard(r, true)));
    } else {
      (p.new_imgs.length ? p.new_imgs : p.source_imgs).forEach((img) => {
        grid.appendChild(createMediaCard(img, true));
      });
    }
    container.appendChild(grid);
  }

  // Docs (prompts / narrations / srt / py)
  if (p.docs.length) {
    const title = document.createElement('h3');
    title.className = 'section-title';
    title.textContent = '📝 提示詞、旁白與字幕劇本（可一鍵複製）';
    container.appendChild(title);

    const grid = document.createElement('div');
    grid.className = 'grid-2';
    p.docs.forEach((d) => {
      const fullText = d.lines.join('\n');
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `
        <div class="media-actions">
          <span class="card-tag">${escapeHtml(d.name)}</span>
          <div style="display:flex; gap:6px;">
            <button class="btn btn-primary btn-sm copy-btn" type="button">📋 複製</button>
            <a class="btn btn-outline btn-sm" href="${encodePath(d.path)}" download>⬇ 下載</a>
          </div>
        </div>
        <pre class="code-preview" style="max-height:300px;">${escapeHtml(fullText)}</pre>
      `;
      card.querySelector('.copy-btn').addEventListener('click', () => copyText(fullText));
      grid.appendChild(card);
    });
    container.appendChild(grid);
  }

  // Clip videos
  if (p.clip_videos.length) {
    const title = document.createElement('h3');
    title.className = 'section-title';
    title.textContent = `🎞️ 分段生成影片素材（共 ${p.clip_videos.length} 支）`;
    container.appendChild(title);

    const grid = document.createElement('div');
    grid.className = 'grid-3';
    p.clip_videos.forEach((v) => grid.appendChild(createVideoCard(v)));
    container.appendChild(grid);
  }
}

/* 4. Skill 與 Muse 講義 */
function renderSkillsAndMuse() {
  const installText = courseData.skill_install_lines.join('\n');
  $('#skill-install-box').textContent = installText;
  $('#copy-skill-cmd-btn').onclick = () => copyText(installText);

  $('#record-skill-box').innerHTML = `
    <ul class="bullet-list">
      ${courseData.record_skill_lines.slice(1).map((l) => `<li>${escapeHtml(l)}</li>`).join('')}
    </ul>
  `;

  const tabs = $('#skill-version-tabs');
  tabs.innerHTML = '';
  const updateSkillView = () => {
    const sk = courseData.skills[currentSkillIdx];
    $('#skill-md-preview').textContent = sk.content;
    $('#copy-skill-md-btn').onclick = () => copyText(sk.content);
    $('#download-skill-md-btn').href = encodePath(sk.path);
  };

  courseData.skills.forEach((sk, idx) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `filter-chip ${idx === currentSkillIdx ? 'active' : ''}`;
    chip.textContent = sk.label;
    chip.addEventListener('click', () => {
      currentSkillIdx = idx;
      $$('#skill-version-tabs .filter-chip').forEach((c, i) => c.classList.toggle('active', i === idx));
      updateSkillView();
    });
    tabs.appendChild(chip);
  });
  updateSkillView();

  const museGuide = courseData.muse_guide_lines.join('\n');
  $('#muse-guide-preview').textContent = museGuide;
  $('#copy-muse-guide-btn').onclick = () => copyText(museGuide);
  $('#muse-ref-pdf').href = encodePath('materials/04MuseAI教學講義/影片創作參考資料.pdf');
  $('#muse-pptx-dl').href = encodePath('materials/04MuseAI教學講義/用Muse做影片-教學簡報-2026-12-13-含三種AI圖表.pptx');
}

/* 5. 100 條 Muse 提示詞 */
function renderMusePrompts(keyword = '') {
  const kw = keyword.trim().toLowerCase();
  const list = courseData.muse_prompts.filter((item) => {
    const modeOk = currentMuseMode === '全部' || item.mode === currentMuseMode;
    const catOk = currentMuseCat === '全部' || item.category === currentMuseCat;
    const kwOk = !kw || item.text.toLowerCase().includes(kw) || item.category.toLowerCase().includes(kw);
    return modeOk && catOk && kwOk;
  });

  const grid = $('#muse-prompts-grid');
  grid.innerHTML = '';
  if (!list.length) {
    grid.innerHTML = '<div class="card">找不到符合條件的提示詞，請嘗試調整篩選條件或關鍵字。</div>';
    return;
  }

  list.forEach((item, idx) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="media-actions">
        <div>
          <span class="card-tag ${item.mode === '影片提示詞' ? 'gold' : ''}">${escapeHtml(item.mode)}</span>
          <span class="card-tag">${escapeHtml(item.category)}</span>
        </div>
        <span class="file-meta">#${idx + 1}</span>
      </div>
      <div class="prompt-box">${escapeHtml(item.text)}</div>
      <button class="btn btn-primary btn-sm copy-btn" type="button">📋 複製提示詞</button>
    `;
    card.querySelector('.copy-btn').addEventListener('click', () => copyText(item.text));
    grid.appendChild(card);
  });
}

/* 6. 創意素材與全部 179 檔 */
function renderCreativeAndFiles(keyword = '') {
  const clipsGrid = $('#creative-clips-grid');
  if (!clipsGrid.children.length) {
    courseData.creative_clips.forEach((f) => {
      if (f.ext === '.mp4') {
        clipsGrid.appendChild(createVideoCard(f));
      } else {
        clipsGrid.appendChild(createMediaCard(f));
      }
    });
  }

  const kw = keyword.trim().toLowerCase();
  const exts = currentFileExtFilter === '全部' ? null : currentFileExtFilter.split(',');
  const filtered = courseData.files.filter((f) => {
    const extOk = !exts || exts.includes(f.ext);
    const kwOk =
      !kw ||
      f.name.toLowerCase().includes(kw) ||
      f.folder.toLowerCase().includes(kw) ||
      f.ext.toLowerCase().includes(kw);
    return extOk && kwOk;
  });

  const table = $('#all-files-table');
  table.innerHTML = '';
  if (!filtered.length) {
    table.innerHTML = '<div class="file-row"><span>找不到符合條件的檔案。</span></div>';
    return;
  }

  filtered.forEach((f) => {
    const row = document.createElement('div');
    row.className = 'file-row';
    row.innerHTML = `
      <div>
        <strong>${escapeHtml(f.name)}</strong>
        <div class="file-meta">${escapeHtml(f.folder)} · ${f.size_mb} MB</div>
      </div>
      <a class="btn btn-outline btn-sm" href="${encodePath(f.path)}" download>⬇ 下載</a>
    `;
    table.appendChild(row);
  });
}

/* 事件綁定 */
document.addEventListener('DOMContentLoaded', () => {
  initAuth();

  $$('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      $$('.tab-btn').forEach((b) => b.classList.remove('active'));
      $$('.tab-panel').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      $(`#tab-${btn.dataset.tab}`).classList.add('active');
    });
  });

  $$('.font-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.documentElement.dataset.font = btn.dataset.font;
      $$('.font-btn').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  $('#theme-toggle').addEventListener('click', () => {
    document.body.classList.toggle('light-theme');
  });

  $('#lock-btn').addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_FLAG);
    location.reload();
  });

  $('#muse-prompt-search').addEventListener('input', (e) => renderMusePrompts(e.target.value));
  $$('#muse-mode-filters .filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      currentMuseMode = chip.dataset.mode;
      $$('#muse-mode-filters .filter-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      renderMusePrompts($('#muse-prompt-search').value);
    });
  });
  $$('#muse-cat-filters .filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      currentMuseCat = chip.dataset.cat;
      $$('#muse-cat-filters .filter-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      renderMusePrompts($('#muse-prompt-search').value);
    });
  });

  $('#file-search').addEventListener('input', (e) => renderCreativeAndFiles(e.target.value));
  $$('#file-ext-filters .filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      currentFileExtFilter = chip.dataset.ext;
      $$('#file-ext-filters .filter-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      renderCreativeAndFiles($('#file-search').value);
    });
  });

  $('#lightbox-close').addEventListener('click', closeLightbox);
  $('#lightbox').addEventListener('click', (e) => {
    if (e.target.id === 'lightbox') closeLightbox();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
  });
});
