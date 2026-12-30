/* 鱼甘 · 曜镜 —— 五栏目独立展厅通用档案浏览器（筛选 / 搜索 / 排序 / 12条分页 / 非对称建筑展板与精密索引双视图 / 高定审片灯箱 / Hash 精准透传） */
(function () {
  'use strict';

  const HASH_RE = /^#p[3-9](?:-(?:fluid|torus|monolith|vault))?(?:-(?:ring|helix|wave|focus))?$/;
  const PAGE_SIZE = 12;

  function getValidHash() {
    const h = (window.location.hash || '').toLowerCase();
    return HASH_RE.test(h) ? h : '#p3';
  }

  function propagateReturnHash() {
    const h = getValidHash();
    document.querySelectorAll('[data-keep-hash]').forEach((a) => {
      const base = a.getAttribute('href').split('#')[0];
      a.setAttribute('href', base + h);
    });
  }

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cornersMarkup() {
    return '<span class="c-corner c-tl" aria-hidden="true"></span>'
      + '<span class="c-corner c-tr" aria-hidden="true"></span>'
      + '<span class="c-corner c-bl" aria-hidden="true"></span>'
      + '<span class="c-corner c-br" aria-hidden="true"></span>';
  }

  function initArchive() {
    propagateReturnHash();

    const root = document.getElementById('archive-root');
    const sectionKey = document.body.dataset.section;
    const backLink = document.getElementById('arch-back');

    // 非列表页（如关于鱼甘）仅接管 Esc 返回与 hash 透传
    if (!root || !sectionKey) {
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && backLink) {
          e.preventDefault();
          window.location.href = backLink.getAttribute('href');
        }
      });
      return;
    }

    const lib = typeof library !== 'undefined' ? library : (window.library || {});
    let rawItems = Array.isArray(lib[sectionKey]) ? lib[sectionKey].slice() : [];

    const heroCountEl = document.getElementById('hero-count');
    if (heroCountEl) heroCountEl.textContent = String(rawItems.length).padStart(2, '0');

    const state = {
      group: '全部',
      query: '',
      sort: 'default',
      view: 'gallery',
      page: 1,
      hoverIdx: 0,
      modalItem: null,
      modalImgIdx: 0
    };

    const elPills = document.getElementById('filter-pills');
    const elSearch = document.getElementById('arch-search');
    const elClear = document.getElementById('search-clear');
    const elSort = document.getElementById('arch-sort');
    const viewBtns = Array.from(document.querySelectorAll('.view-btn'));
    const elStatus = document.getElementById('arch-status-text');
    const elPageInfo = document.getElementById('arch-page-info');
    const elPager = document.getElementById('arch-pager');
    const modal = document.getElementById('arch-modal');
    const mImg = document.getElementById('modal-img');
    const mCount = document.getElementById('modal-img-count');
    const mPrev = document.getElementById('modal-prev');
    const mNext = document.getElementById('modal-next');
    const mTag = document.getElementById('modal-tag');
    const mTitle = document.getElementById('modal-title');
    const mMeta = document.getElementById('modal-meta');
    const mText = document.getElementById('modal-text');
    const mActions = document.getElementById('modal-actions');
    const mClose = document.getElementById('modal-close');

    function getFiltered() {
      const q = state.query.trim().toLowerCase();
      let list = rawItems.filter((it) => {
        if (state.group !== '全部' && it.group !== state.group) return false;
        if (!q) return true;
        const hay = `${it.title || ''} ${it.group || ''} ${it.meta || ''} ${it.text || ''}`.toLowerCase();
        return hay.includes(q);
      });
      if (state.sort === 'title-asc') {
        list = list.slice().sort((a, b) => String(a.title).localeCompare(String(b.title), 'zh-CN'));
      } else if (state.sort === 'reverse') {
        list = list.slice().reverse();
      }
      return list;
    }

    function renderPills() {
      const counts = new Map();
      counts.set('全部', rawItems.length);
      rawItems.forEach((it) => {
        const g = it.group || '未分类';
        counts.set(g, (counts.get(g) || 0) + 1);
      });
      elPills.innerHTML = '';
      counts.forEach((cnt, g) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-pill';
        btn.setAttribute('aria-pressed', String(state.group === g));
        btn.innerHTML = `<span>${escHtml(g)}</span><span class="p-cnt">${String(cnt).padStart(2, '0')}</span>`;
        btn.addEventListener('click', () => {
          state.group = g;
          state.page = 1;
          render();
        });
        elPills.appendChild(btn);
      });
    }

    function buildActionMarkup(item, compact) {
      const h = getValidHash();
      const parts = [];
      if (item.demo) {
        const isInternalStudy = item.demo.startsWith('交互/');
        const href = isInternalStudy ? item.demo + h : item.demo;
        const attrs = isInternalStudy ? '' : ' target="_blank" rel="noopener noreferrer"';
        parts.push(`<a class="act-link is-primary" href="${escHtml(href)}"${attrs}>在线试玩 ↗</a>`);
      }
      if (Array.isArray(item.files)) {
        item.files.forEach((f) => {
          parts.push(`<a class="act-link is-primary" href="${escHtml(f.url)}" download>${escHtml(f.label || '下载')} ↓</a>`);
        });
      }
      if (item.related) {
        const relHref = `鱼甘-模型下载.html?item=${encodeURIComponent(item.related)}${h}`;
        parts.push(`<a class="act-link" href="${escHtml(relHref)}">关联模型 ↗</a>`);
      }
      if (item.source) {
        if (item.source.startsWith('#')) {
          parts.push(`<a class="act-link" href="${escHtml(item.source)}">${escHtml(item.sourceName || '前往展区')}</a>`);
        } else {
          parts.push(`<a class="act-link" href="${escHtml(item.source)}" target="_blank" rel="noopener noreferrer">${escHtml(item.sourceName || '原文出处')} ↗</a>`);
        }
      }
      if (!compact) {
        parts.push(`<button type="button" class="act-link" data-open-detail="1">展开审阅 →</button>`);
      }
      return parts.join('');
    }

    function renderPager(totalPages) {
      elPager.innerHTML = '';
      if (totalPages <= 1) {
        elPager.hidden = true;
        return;
      }
      elPager.hidden = false;

      const addBtn = (label, targetPage, disabled, current) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'pager-btn';
        b.textContent = label;
        b.disabled = disabled;
        if (current) b.setAttribute('aria-current', 'page');
        b.addEventListener('click', () => {
          state.page = targetPage;
          render();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        elPager.appendChild(b);
      };

      addBtn('← PREV', state.page - 1, state.page <= 1, false);

      const pages = new Set([1, totalPages, state.page, state.page - 1, state.page + 1]);
      const sorted = Array.from(pages).filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
      let prev = 0;
      sorted.forEach((p) => {
        if (prev && p - prev > 1) {
          const span = document.createElement('span');
          span.textContent = '…';
          span.style.padding = '0 4px';
          span.style.opacity = '0.5';
          elPager.appendChild(span);
        }
        addBtn(String(p).padStart(2, '0'), p, false, p === state.page);
        prev = p;
      });

      addBtn('NEXT →', state.page + 1, state.page >= totalPages, false);
    }

    function render() {
      renderPills();
      const filtered = getFiltered();
      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      if (state.page > totalPages) state.page = totalPages;

      const start = (state.page - 1) * PAGE_SIZE;
      const slice = filtered.slice(start, start + PAGE_SIZE);

      elStatus.innerHTML = `<span class="arch-status-left"><span class="arch-wave-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span>ARCHIVE INDEX  ·  ${String(slice.length).padStart(2, '0')} / ${String(total).padStart(2, '0')} PLATES</span></span>`;
      elPageInfo.textContent = `PAGE ${String(state.page).padStart(2, '0')} / ${String(totalPages).padStart(2, '0')}`;
      elClear.hidden = !state.query;
      if (heroCountEl) heroCountEl.textContent = String(rawItems.length).padStart(2, '0');

      viewBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === state.view)));

      if (!slice.length) {
        root.innerHTML = `
          <div class="arch-empty">
            <p>未找到与“${escHtml(state.query || state.group)}”匹配的记录。</p>
            <button type="button" class="act-link is-primary" id="arch-reset">重置筛选</button>
          </div>
        `;
        const reset = document.getElementById('arch-reset');
        if (reset) {
          reset.addEventListener('click', () => {
            state.group = '全部';
            state.query = '';
            state.page = 1;
            elSearch.value = '';
            render();
          });
        }
        renderPager(1);
        return;
      }

      if (state.view === 'gallery') {
        const grid = document.createElement('div');
        grid.className = 'arch-grid';
        // 第 1 页、默认顺序且至少 3 条记录时，首条以全宽主展板呈现，打造顶级建筑展册节奏
        const enableFeatured = state.page === 1 && state.sort === 'default' && !state.query && slice.length >= 3;

        slice.forEach((item, idx) => {
          const globalNum = String(start + idx + 1).padStart(2, '0');
          const imgs = Array.isArray(item.images) && item.images.length ? item.images : [];
          const cover = imgs[0] || '';
          const isFeat = enableFeatured && idx === 0;
          const art = document.createElement('article');
          art.className = 'arch-card' + (isFeat ? ' is-featured' : '');
          art.innerHTML = `
            <div class="card-media-wrap">
              ${cornersMarkup()}
              <button type="button" class="card-media-btn" aria-label="查看 ${escHtml(item.title)} 详情">
                ${cover ? `<img src="${escHtml(cover)}" alt="${escHtml(item.title)}" loading="lazy">` : ''}
                ${imgs.length > 1 ? `<span class="card-img-count">${String(imgs.length).padStart(2, '0')} VIEWS</span>` : ''}
              </button>
            </div>
            <div class="card-copy-col">
              <div>
                <div class="card-top-meta">
                  <span>NO.${globalNum}</span>
                  <span>${escHtml(item.group || 'ARCHIVE')}</span>
                </div>
                <div class="card-head" style="margin-top:12px">
                  <button type="button" class="card-title-btn">
                    <span class="card-title">${escHtml(item.title)}</span>
                  </button>
                </div>
                <div class="card-meta" style="margin-top:6px">${escHtml(item.meta || '')}</div>
                <p class="card-desc" style="margin-top:12px">${escHtml(item.text || '')}</p>
              </div>
              <div class="card-actions">${buildActionMarkup(item, false)}</div>
            </div>
          `;
          art.querySelector('.card-media-btn').addEventListener('click', () => openModal(item));
          art.querySelector('.card-title-btn').addEventListener('click', () => openModal(item));
          const openBtn = art.querySelector('[data-open-detail]');
          if (openBtn) openBtn.addEventListener('click', () => openModal(item));
          // 黑曜展台专属轻量 3D 视差微倾检视（Charlex 展品手感，零重排零模糊）
          if (document.body.classList.contains('theme-obsidian') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const mediaWrap = art.querySelector('.card-media-wrap');
            mediaWrap.addEventListener('pointermove', (ev) => {
              const r = mediaWrap.getBoundingClientRect();
              const nx = (ev.clientX - r.left) / r.width - 0.5;
              const ny = (ev.clientY - r.top) / r.height - 0.5;
              mediaWrap.style.transform = `perspective(960px) rotateX(${(-ny * 5.2).toFixed(2)}deg) rotateY(${(nx * 6.4).toFixed(2)}deg)`;
            }, { passive: true });
            mediaWrap.addEventListener('pointerleave', () => {
              mediaWrap.style.transform = '';
            });
          }
          grid.appendChild(art);
        });
        root.innerHTML = '';
        root.appendChild(grid);
      } else {
        const wrap = document.createElement('div');
        wrap.className = 'arch-index-wrap';
        const rail = document.createElement('div');
        rail.className = 'arch-index-rail';
        const ul = document.createElement('ul');
        ul.className = 'arch-index-list';

        state.hoverIdx = Math.min(state.hoverIdx, slice.length - 1);
        const first = slice[state.hoverIdx] || slice[0];

        const aside = document.createElement('aside');
        aside.className = 'index-preview-box';
        aside.innerHTML = `
          <div class="index-preview-wrap" id="idx-prev-wrap">
            <span class="idx-ghost" aria-hidden="true"></span>
            ${cornersMarkup()}
            <div class="index-preview-frame"><img id="idx-prev-img" src="${escHtml((first.images && first.images[0]) || '')}" alt="${escHtml(first.title)}"></div>
          </div>
          <div class="index-preview-meta"><span id="idx-prev-title">${escHtml(first.title)}</span><span id="idx-prev-group">${escHtml(first.group || '')}</span></div>
        `;

        let popTimer = null;
        const updatePreview = (i) => {
          state.hoverIdx = i;
          const it = slice[i];
          if (!it) return;
          const wrapEl = aside.querySelector('#idx-prev-wrap');
          const img = aside.querySelector('#idx-prev-img');
          const tEl = aside.querySelector('#idx-prev-title');
          const gEl = aside.querySelector('#idx-prev-group');
          if (img && it.images && it.images[0]) {
            img.src = it.images[0];
            img.alt = it.title;
          }
          if (tEl) tEl.textContent = it.title;
          if (gEl) gEl.textContent = it.group || '';
          if (wrapEl) {
            wrapEl.classList.add('is-pop');
            clearTimeout(popTimer);
            popTimer = setTimeout(() => wrapEl.classList.remove('is-pop'), 220);
          }
          Array.from(ul.querySelectorAll('.index-row-btn')).forEach((b, bi) => {
            b.classList.toggle('is-active', bi === i);
          });
        };

        slice.forEach((item, idx) => {
          const globalNum = String(start + idx + 1).padStart(2, '0');
          const li = document.createElement('li');
          li.className = 'index-row';
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'index-row-btn' + (idx === state.hoverIdx ? ' is-active' : '');
          btn.innerHTML = `
            <span class="ir-num">${globalNum}</span>
            <span class="ir-title">${escHtml(item.title)}</span>
            <span class="ir-group">${escHtml(item.group || '')}</span>
            <span class="ir-meta">${escHtml(item.meta || '')}</span>
            <span class="ir-arrow" aria-hidden="true">→</span>
          `;
          btn.addEventListener('mouseenter', () => updatePreview(idx));
          btn.addEventListener('focus', () => updatePreview(idx));
          btn.addEventListener('click', () => openModal(item));
          li.appendChild(btn);
          ul.appendChild(li);
        });

        rail.appendChild(ul);
        wrap.appendChild(rail);
        wrap.appendChild(aside);
        root.innerHTML = '';
        root.appendChild(wrap);
      }

      renderPager(totalPages);
    }

    function syncModalImage() {
      if (!state.modalItem) return;
      const imgs = Array.isArray(state.modalItem.images) ? state.modalItem.images : [];
      if (!imgs.length) return;
      state.modalImgIdx = (state.modalImgIdx + imgs.length) % imgs.length;
      mImg.src = imgs[state.modalImgIdx];
      mImg.alt = `${state.modalItem.title} 图 ${state.modalImgIdx + 1}`;
      mCount.textContent = `VIEW ${String(state.modalImgIdx + 1).padStart(2, '0')} / ${String(imgs.length).padStart(2, '0')}`;
      mPrev.hidden = imgs.length <= 1;
      mNext.hidden = imgs.length <= 1;
    }

    function openModal(item) {
      state.modalItem = item;
      state.modalImgIdx = 0;
      mTag.textContent = `${item.group || 'ARCHIVE'} · PLATE DETAIL`;
      mTitle.textContent = item.title || '';
      mMeta.textContent = item.meta || '';
      mText.textContent = item.text || '';
      mActions.innerHTML = buildActionMarkup(item, true);
      syncModalImage();
      modal.hidden = false;
      document.body.style.overflow = 'hidden';
      mClose.focus({ preventScroll: true });
    }

    function closeModal() {
      if (!state.modalItem) return;
      state.modalItem = null;
      modal.hidden = true;
      mImg.removeAttribute('src');
      document.body.style.overflow = '';
    }

    elSearch.addEventListener('input', () => {
      state.query = elSearch.value;
      state.page = 1;
      render();
    });
    elClear.addEventListener('click', () => {
      state.query = '';
      elSearch.value = '';
      state.page = 1;
      render();
      elSearch.focus();
    });
    elSort.addEventListener('change', () => {
      state.sort = elSort.value;
      state.page = 1;
      render();
    });
    viewBtns.forEach((b) => {
      b.addEventListener('click', () => {
        state.view = b.dataset.view;
        render();
      });
    });

    mPrev.addEventListener('click', () => { state.modalImgIdx -= 1; syncModalImage(); });
    mNext.addEventListener('click', () => { state.modalImgIdx += 1; syncModalImage(); });
    mClose.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    document.addEventListener('keydown', (e) => {
      if (state.modalItem) {
        if (e.key === 'Escape') { e.preventDefault(); closeModal(); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); state.modalImgIdx -= 1; syncModalImage(); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); state.modalImgIdx += 1; syncModalImage(); }
        return;
      }
      if (e.key === 'Escape' && document.activeElement !== elSearch && backLink) {
        e.preventDefault();
        window.location.href = backLink.getAttribute('href');
      }
    });

    window.addEventListener('hashchange', propagateReturnHash);

    window.__YUGAN_ARCHIVE__ = {
      setItems: (items) => {
        rawItems = Array.isArray(items) ? items.slice() : [];
        state.group = '全部';
        state.query = '';
        state.page = 1;
        elSearch.value = '';
        render();
      },
      getState: () => ({ ...state, totalRaw: rawItems.length, filteredCount: getFiltered().length }),
      openModalByTitle: (title) => {
        const hit = rawItems.find((x) => x.title === title);
        if (hit) openModal(hit);
      },
      closeModal
    };

    render();

    const params = new URLSearchParams(window.location.search);
    const jumpItem = params.get('item');
    if (jumpItem) {
      const hit = rawItems.find((x) => x.title === jumpItem);
      if (hit) openModal(hit);
    }
  }

  document.addEventListener('DOMContentLoaded', initArchive);
})();
