(() => {
  "use strict";

  const MOBILE_BREAKPOINT = 768;
  const AUDIO_EXTENSIONS = [".mp3", ".ogg", ".wav", ".m4a", ".aac", ".flac", ".webm"];
  const FIGURE_ALT_MAP = {
    "assets/V1.png": "지연 경험 횟수별(0회~4회+) 멤버십 해지율 막대 그래프 및 지연 +1회당 해지 오즈비 1.507배 요약 시각화",
    "assets/V2.png": "당일 배송지 수 구간별 지연율(301건+ 20.98%) 및 지역 유형별 지연율(도서산간 35.51%) 비교 차트",
    "assets/V3.png": "정시 대비 지연 시 고객 평점 하락(4.71점→3.01점) 및 CS 접수율 상승(2.84%→41.75%), 지연 시간 구간별 CS 접수율 차트",
    "assets/V4.png": "정책별 연간 순편익 비교 차트: 가치가중 케어·280건 상한제 흑자 대비 전 회원 1만원 쿠폰(-205.13억원) 순손실",
    "assets/V5.png": "6개월 3단계 실행 로드맵(M1~M2 즉시 시행, M3~M4 파일럿·시스템화, M5~M6 전사 확대)"
  };

  const state = {
    data: null,
    pages: [],
    currentIndex: 0,
    mode: null, // "desktop" | "mobile"
    pageFlip: null,
    motionVisible: false,
    motionTimers: [],
    motionRafs: [],
    lastLightboxTrigger: null,
    touchStartX: null,
    touchStartY: null,
    touchDragging: false
  };

  const els = {
    topbarTitle: document.getElementById("topbar-title"),
    btnCover: document.getElementById("btn-cover"),
    btnToc: document.getElementById("btn-toc"),
    btnPrev: document.getElementById("btn-prev"),
    btnNext: document.getElementById("btn-next"),
    pageIndicator: document.getElementById("page-indicator"),
    audioControls: document.getElementById("audio-controls"),
    audioToggle: document.getElementById("audio-toggle"),
    audioVolume: document.getElementById("audio-volume"),
    bgmAudio: document.getElementById("bgm-audio"),
    statusBanner: document.getElementById("status-banner"),
    flipbookStage: document.getElementById("flipbook-stage"),
    bookHost: document.getElementById("book-host"),
    mobileStage: document.getElementById("mobile-stage"),
    mobileViewport: document.getElementById("mobile-viewport"),
    mobileTrack: document.getElementById("mobile-track"),
    gestureHint: document.getElementById("gesture-hint"),
    pageDots: document.getElementById("page-dots"),
    lightbox: document.getElementById("lightbox"),
    lightboxClose: document.getElementById("lightbox-close"),
    lightboxImg: document.getElementById("lightbox-img"),
    lightboxCaption: document.getElementById("lightbox-caption")
  };

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  function prefersReducedMotion() {
    return reducedMotionQuery.matches;
  }

  function isNonEmpty(value) {
    return typeof value === "string" ? value.trim().length > 0 : value !== null && value !== undefined;
  }

  function stopFlipInterference(element) {
    const stop = (event) => {
      event.stopPropagation();
    };
    element.addEventListener("mousedown", stop);
    element.addEventListener("touchstart", stop, { passive: true });
  }

  function getFigureAlt(figurePath, pageTitle) {
    if (FIGURE_ALT_MAP[figurePath]) {
      return FIGURE_ALT_MAP[figurePath];
    }
    return `${pageTitle} 시각화 차트`;
  }

  function getMotionPageIndex() {
    return state.pages.findIndex((page) => Boolean(page.motion));
  }

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function createPageHeader(page, totalPages) {
    const header = createEl("header", "page-header");
    const left = createEl("div", "page-header-left");
    const title = createEl("h2", "page-title", page.title || "");
    left.appendChild(title);

    if (page.key) {
      left.appendChild(createEl("span", "page-key-badge", "핵심 분석"));
    }

    const pageBadge = createEl("span", "page-no-badge", `${page.no} / ${totalPages}`);
    header.append(left, pageBadge);
    return header;
  }

  function createFigureBlock(figurePath, pageTitle, variantClass) {
    const figureWrap = createEl("figure", "figure-card");
    const btn = createEl("button", `figure-btn ${variantClass || ""}`.trim());
    btn.type = "button";
    const altText = getFigureAlt(figurePath, pageTitle);
    btn.setAttribute("aria-label", `${altText} 크게 보기`);

    const img = createEl("img", "figure-img");
    img.src = figurePath;
    img.alt = altText;
    img.loading = "eager";

    const hint = createEl("span", "figure-hint", "클릭하여 크게 보기");
    btn.append(img, hint);

    stopFlipInterference(btn);
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      openLightbox(figurePath, altText, btn);
    });

    figureWrap.appendChild(btn);
    return figureWrap;
  }

  function createMotionBlock(motion) {
    const card = createEl("section", "motion-card");
    card.setAttribute("aria-label", motion.label || "지표 애니메이션");

    const head = createEl("div", "motion-head");
    const label = createEl("h3", "motion-label", motion.label || "");
    const replayBtn = createEl("button", "motion-replay-btn", "다시 보기");
    replayBtn.type = "button";
    stopFlipInterference(replayBtn);
    replayBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      playMotionEffect(false);
    });
    head.append(label, replayBtn);

    const barsWrap = createEl("div", "motion-bars");
    const bars = Array.isArray(motion.bars) ? motion.bars : [];
    const maxY = bars.reduce((max, b) => Math.max(max, Number(b.y) || 0), 0) || 1;

    bars.forEach((bar) => {
      const hasCaution = isNonEmpty(bar.caution);
      const row = createEl("div", hasCaution ? "motion-row motion-row--caution" : "motion-row");
      const xLabel = createEl("span", "motion-x", bar.x || "");
      const track = createEl("div", "motion-track");
      const fill = createEl("div", "motion-fill");
      const targetVal = Number(bar.y) || 0;
      const targetPct = (targetVal / maxY) * 100;
      fill.dataset.targetWidth = String(targetPct);
      fill.dataset.targetValue = String(targetVal);
      track.appendChild(fill);

      const valWrap = createEl("div", "motion-value-wrap");
      const valText = createEl("span", "motion-value", "0.00%");
      valText.dataset.targetValue = String(targetVal);
      valWrap.appendChild(valText);

      if (hasCaution) {
        const caution = createEl("span", "motion-caution", bar.caution);
        valWrap.appendChild(caution);
      }

      row.append(xLabel, track, valWrap);
      barsWrap.appendChild(row);
    });

    card.append(head, barsWrap);
    return card;
  }

  function renderPageElement(page, totalPages) {
    const pageEl = createEl("article", `page page--${page.type}`);
    pageEl.dataset.pageNo = String(page.no);
    pageEl.setAttribute("aria-label", `${page.no}쪽: ${page.title || ""}`);

    if (page.type === "cover" || page.type === "credits") {
      pageEl.dataset.density = "hard";
    }

    const inner = createEl("div", "page-inner");

    if (page.type === "cover") {
      const frame = createEl("div", "cover-frame");
      const kicker = createEl("div", "cover-kicker", "DATA ANALYSIS E-BOOK");

      const main = createEl("div", "cover-main");
      main.appendChild(createEl("div", "cover-rule"));
      main.appendChild(createEl("h1", "cover-title", page.title || ""));
      if (isNonEmpty(page.subtitle)) {
        main.appendChild(createEl("p", "cover-subtitle", page.subtitle));
      }

      const meta = createEl("div", "cover-meta");
      if (isNonEmpty(page.affiliation)) {
        meta.appendChild(createEl("div", "cover-affiliation", page.affiliation));
      }

      const extraFields = [
        { label: "작성자", val: page.author },
        { label: "학번", val: page.student_id },
        { label: "작성일", val: page.date }
      ].filter((item) => isNonEmpty(item.val));

      if (extraFields.length > 0) {
        const extraRow = createEl("div", "cover-extra");
        extraFields.forEach((item) => {
          extraRow.appendChild(createEl("span", "", `${item.label}: ${item.val}`));
        });
        meta.appendChild(extraRow);
      }

      if (isNonEmpty(page.note)) {
        meta.appendChild(createEl("div", "cover-note", page.note));
      }

      frame.append(kicker, main, meta);
      inner.appendChild(frame);
      pageEl.appendChild(inner);
      return pageEl;
    }

    inner.appendChild(createPageHeader(page, totalPages));
    const content = createEl("div", "page-content");

    if (page.type === "toc") {
      const list = createEl("ul", "toc-list");
      (page.items || []).forEach((item) => {
        const li = createEl("li");
        const btn = createEl("button", "toc-item");
        btn.type = "button";
        btn.dataset.targetPage = String(item.page);
        btn.setAttribute("aria-label", `${item.label}, ${item.page}쪽으로 이동`);

        const label = createEl("span", "toc-label", item.label || "");
        const dots = createEl("span", "toc-dots");
        dots.setAttribute("aria-hidden", "true");
        const pageNum = createEl("span", "toc-page", `${item.page}쪽`);

        btn.append(label, dots, pageNum);
        stopFlipInterference(btn);
        btn.addEventListener("click", (event) => {
          event.stopPropagation();
          goToPageIndex(Number(item.page) - 1);
        });

        li.appendChild(btn);
        list.appendChild(li);
      });
      content.appendChild(list);
    } else if (page.type === "summary") {
      if (isNonEmpty(page.conclusion)) {
        content.appendChild(createEl("div", "conclusion-box", page.conclusion));
      }

      if (Array.isArray(page.metrics) && page.metrics.length > 0) {
        const grid = createEl("div", "metrics-grid");
        page.metrics.forEach((m) => {
          const card = createEl("div", "metric-card");
          card.appendChild(createEl("div", "metric-value", m.value || ""));
          card.appendChild(createEl("div", "metric-label", m.label || ""));
          grid.appendChild(card);
        });
        content.appendChild(grid);
      }

      if (Array.isArray(page.requests) && page.requests.length > 0) {
        const reqBlock = createEl("div", "requests-block");
        reqBlock.appendChild(createEl("h3", "requests-heading", "주요 의사결정 요청"));
        const reqList = createEl("ol", "requests-list");
        page.requests.forEach((req) => {
          reqList.appendChild(createEl("li", "", req));
        });
        reqBlock.appendChild(reqList);
        content.appendChild(reqBlock);
      }

      if (isNonEmpty(page.figure)) {
        content.appendChild(createFigureBlock(page.figure, page.title, "figure-btn--compact"));
      }
    } else if (page.type === "chapter") {
      const hasMotion = Boolean(page.motion);
      if (Array.isArray(page.bullets) && page.bullets.length > 0) {
        const ul = createEl("ul", hasMotion ? "bullet-list bullet-list--compact" : "bullet-list");
        page.bullets.forEach((text) => {
          ul.appendChild(createEl("li", "bullet-item", text));
        });
        content.appendChild(ul);
      }

      if (hasMotion) {
        content.appendChild(createMotionBlock(page.motion));
      }

      if (isNonEmpty(page.figure)) {
        content.appendChild(
          createFigureBlock(page.figure, page.title, hasMotion ? "figure-btn--motion" : "")
        );
      }
    } else if (page.type === "credits") {
      if (Array.isArray(page.references) && page.references.length > 0) {
        const sec = createEl("section", "credits-section");
        sec.appendChild(createEl("h3", "credits-heading", "참고 출처"));
        const ul = createEl("ul", "credits-list");
        page.references.forEach((ref) => {
          ul.appendChild(createEl("li", "", ref));
        });
        sec.appendChild(ul);
        content.appendChild(sec);
      }

      if (isNonEmpty(page.ai_usage)) {
        const sec = createEl("section", "credits-section");
        sec.appendChild(createEl("h3", "credits-heading", "AI 활용 내역"));
        sec.appendChild(createEl("p", "credits-list", page.ai_usage));
        content.appendChild(sec);
      }

      if (page.music && typeof page.music === "object") {
        const musicRows = [
          { label: "제목", value: page.music.title },
          { label: "아티스트", value: page.music.author },
          { label: "라이선스", value: page.music.license },
          { label: "출처 URL", value: page.music.url, isUrl: true }
        ].filter((row) => isNonEmpty(row.value));

        if (musicRows.length > 0) {
          const sec = createEl("section", "credits-section");
          sec.appendChild(createEl("h3", "credits-heading", "배경음악 출처 및 라이선스"));
          const dl = createEl("dl", "credits-meta-list");
          musicRows.forEach((row) => {
            dl.appendChild(createEl("dt", "", row.label));
            const dd = createEl("dd");
            if (row.isUrl && /^https?:\/\//i.test(row.value.trim())) {
              const link = createEl("a", "", row.value.trim());
              link.href = row.value.trim();
              link.target = "_blank";
              link.rel = "noopener noreferrer";
              stopFlipInterference(link);
              dd.appendChild(link);
            } else {
              dd.textContent = row.value;
            }
            dl.appendChild(dd);
          });
          sec.appendChild(dl);
          content.appendChild(sec);
        }
      }
    }

    inner.appendChild(content);

    if (isNonEmpty(page.sources)) {
      inner.appendChild(createEl("footer", "page-sources", page.sources));
    }

    pageEl.appendChild(inner);
    return pageEl;
  }

  function clearMotionAnimations() {
    state.motionTimers.forEach((id) => window.clearTimeout(id));
    state.motionTimers = [];
    state.motionRafs.forEach((id) => window.cancelAnimationFrame(id));
    state.motionRafs = [];
  }

  function getActiveMotionCards() {
    const root = state.mode === "desktop" ? els.bookHost : els.mobileTrack;
    return Array.from(root.querySelectorAll(".motion-card"));
  }

  function playMotionEffect(immediate = false) {
    clearMotionAnimations();
    const cards = getActiveMotionCards();
    if (cards.length === 0) return;

    const instant = immediate || prefersReducedMotion();

    cards.forEach((card) => {
      const rows = Array.from(card.querySelectorAll(".motion-row"));

      // Reset before animation
      rows.forEach((row) => {
        const fill = row.querySelector(".motion-fill");
        const val = row.querySelector(".motion-value");
        const caution = row.querySelector(".motion-caution");
        const targetWidth = Number(fill.dataset.targetWidth) || 0;
        const targetValue = Number(val.dataset.targetValue) || 0;

        if (instant) {
          fill.style.width = `${targetWidth}%`;
          val.textContent = `${targetValue.toFixed(2)}%`;
          if (caution) caution.classList.add("is-visible");
        } else {
          fill.style.width = "0%";
          val.textContent = "0.00%";
          if (caution) caution.classList.remove("is-visible");
        }
      });

      if (instant) return;

      rows.forEach((row, idx) => {
        const fill = row.querySelector(".motion-fill");
        const val = row.querySelector(".motion-value");
        const caution = row.querySelector(".motion-caution");
        const targetWidth = Number(fill.dataset.targetWidth) || 0;
        const targetValue = Number(val.dataset.targetValue) || 0;

        const timerId = window.setTimeout(() => {
          const duration = 380;
          const start = performance.now();

          const step = (now) => {
            const elapsed = now - start;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);

            fill.style.width = `${(targetWidth * eased).toFixed(3)}%`;
            val.textContent = `${(targetValue * eased).toFixed(2)}%`;

            if (progress < 1) {
              const rafId = window.requestAnimationFrame(step);
              state.motionRafs.push(rafId);
            } else {
              fill.style.width = `${targetWidth}%`;
              val.textContent = `${targetValue.toFixed(2)}%`;
              if (caution) caution.classList.add("is-visible");
            }
          };

          const rafId = window.requestAnimationFrame(step);
          state.motionRafs.push(rafId);
        }, idx * 210);

        state.motionTimers.push(timerId);
      });
    });
  }

  function getDesktopVisibleIndices() {
    if (!state.pageFlip) return [state.currentIndex];
    try {
      const collection = state.pageFlip.getPageCollection();
      const spreads = collection.getSpread();
      const spreadIdx = collection.getCurrentSpreadIndex();
      if (spreads && spreads[spreadIdx]) {
        return spreads[spreadIdx];
      }
    } catch (_) {
      // Fallback below
    }
    return [state.currentIndex];
  }

  function syncUiForCurrentView() {
    const total = state.pages.length;
    if (total === 0) return;

    let visibleIndices = [state.currentIndex];
    let canPrev = state.currentIndex > 0;
    let canNext = state.currentIndex < total - 1;

    if (state.mode === "desktop" && state.pageFlip) {
      visibleIndices = getDesktopVisibleIndices();
      const collection = state.pageFlip.getPageCollection();
      const spreads = collection.getSpread();
      const spreadIdx = collection.getCurrentSpreadIndex();
      canPrev = spreadIdx > 0;
      canNext = spreadIdx < spreads.length - 1;
    }

    if (visibleIndices.length === 2) {
      els.pageIndicator.textContent = `${visibleIndices[0] + 1}–${visibleIndices[1] + 1} / ${total}쪽`;
    } else {
      els.pageIndicator.textContent = `${visibleIndices[0] + 1} / ${total}쪽`;
    }

    els.btnPrev.disabled = !canPrev;
    els.btnNext.disabled = !canNext;

    const dots = els.pageDots.querySelectorAll(".page-dot");
    dots.forEach((dot, idx) => {
      const active = visibleIndices.includes(idx);
      dot.classList.toggle("is-active", active);
      dot.setAttribute("aria-current", active ? "page" : "false");
    });

    const motionIdx = getMotionPageIndex();
    const isMotionNowVisible = motionIdx >= 0 && visibleIndices.includes(motionIdx);

    if (isMotionNowVisible && !state.motionVisible) {
      state.motionVisible = true;
      playMotionEffect(false);
    } else if (!isMotionNowVisible && state.motionVisible) {
      state.motionVisible = false;
      clearMotionAnimations();
    }
  }

  function buildPageDots() {
    els.pageDots.innerHTML = "";
    state.pages.forEach((page, idx) => {
      const dot = createEl("button", "page-dot");
      dot.type = "button";
      dot.setAttribute("aria-label", `${page.no}쪽 ${page.title}로 이동`);
      dot.title = `${page.no}쪽 · ${page.title}`;
      dot.addEventListener("click", () => goToPageIndex(idx));
      els.pageDots.appendChild(dot);
    });
  }

  function destroyDesktopBook() {
    clearMotionAnimations();
    state.motionVisible = false;
    if (state.pageFlip) {
      try {
        state.pageFlip.destroy();
      } catch (_) {
        // Ignore cleanup errors
      }
      state.pageFlip = null;
    }
    els.bookHost.innerHTML = "";
  }

  function initDesktopMode() {
    destroyDesktopBook();
    state.mode = "desktop";
    els.mobileStage.hidden = true;
    els.flipbookStage.hidden = false;
    els.gestureHint.textContent = "클릭 · 드래그 · 방향키(← →)로 쪽을 넘길 수 있습니다";

    const bookContainer = createEl("div", "book-container");
    bookContainer.id = "book-container";
    const total = state.pages.length;

    state.pages.forEach((page) => {
      bookContainer.appendChild(renderPageElement(page, total));
    });
    els.bookHost.appendChild(bookContainer);

    const reduce = prefersReducedMotion();
    const pageFlip = new window.St.PageFlip(bookContainer, {
      width: 520,
      height: 680,
      size: "stretch",
      minWidth: 320,
      maxWidth: 600,
      minHeight: 420,
      maxHeight: 740,
      maxShadowOpacity: reduce ? 0 : 0.35,
      drawShadow: !reduce,
      showCover: true,
      usePortrait: false,
      mobileScrollSupport: false,
      flippingTime: reduce ? 1 : 650,
      showPageCorners: !reduce,
      swipeDistance: 30,
      clickEventForward: true,
      startPage: state.currentIndex
    });

    pageFlip.loadFromHTML(bookContainer.querySelectorAll(".page"));
    state.pageFlip = pageFlip;
    pageFlip.on("changeState", (e) => { if (e.data === "flipping" && window.__pageSfx) window.__pageSfx(); });

    pageFlip.on("init", (e) => {
      state.currentIndex = e.data && typeof e.data.page === "number" ? e.data.page : state.currentIndex;
      syncUiForCurrentView();
    });

    pageFlip.on("flip", (e) => {
      if (typeof e.data === "number") {
        state.currentIndex = e.data;
      }
      syncUiForCurrentView();
    });

    window.setTimeout(syncUiForCurrentView, 30);
  }

  function initMobileMode() {
    destroyDesktopBook();
    state.mode = "mobile";
    els.flipbookStage.hidden = true;
    els.mobileStage.hidden = false;
    els.gestureHint.textContent = "좌우 스와이프 · 방향키(← →)로 쪽을 넘길 수 있습니다";

    els.mobileTrack.innerHTML = "";
    const total = state.pages.length;

    state.pages.forEach((page) => {
      const slide = createEl("div", "mobile-slide");
      slide.appendChild(renderPageElement(page, total));
      els.mobileTrack.appendChild(slide);
    });

    applyMobileSlidePosition(false);
    syncUiForCurrentView();
  }

  function applyMobileSlidePosition(animate = true) {
    if (!animate || prefersReducedMotion()) {
      els.mobileTrack.style.transition = "none";
    } else {
      els.mobileTrack.style.transition = "";
    }
    els.mobileTrack.style.transform = `translate3d(-${state.currentIndex * 100}%, 0, 0)`;
    if (!animate && !prefersReducedMotion()) {
      // Force reflow so subsequent transitions animate normally
      void els.mobileTrack.offsetWidth;
      els.mobileTrack.style.transition = "";
    }
  }

  function goToPageIndex(targetIndex) {
    const clamped = Math.max(0, Math.min(state.pages.length - 1, targetIndex));

    if (state.mode === "desktop" && state.pageFlip) {
      const visible = getDesktopVisibleIndices();
      if (visible.includes(clamped)) {
        syncUiForCurrentView();
        return;
      }
      if (prefersReducedMotion()) {
        state.pageFlip.turnToPage(clamped);
        state.currentIndex = clamped;
        syncUiForCurrentView();
      } else {
        state.pageFlip.flip(clamped, "top");
      }
    } else if (state.mode === "mobile") {
      state.currentIndex = clamped;
      applyMobileSlidePosition(true);
      syncUiForCurrentView();
    }
  }

  function goPrev() {
    if (state.mode === "desktop" && state.pageFlip) {
      if (els.btnPrev.disabled) return;
      if (prefersReducedMotion()) {
        state.pageFlip.turnToPrevPage();
        state.currentIndex = state.pageFlip.getCurrentPageIndex();
        syncUiForCurrentView();
      } else {
        state.pageFlip.flipPrev("top");
      }
    } else if (state.mode === "mobile") {
      if (state.currentIndex > 0) {
        goToPageIndex(state.currentIndex - 1);
      }
    }
  }

  function goNext() {
    if (state.mode === "desktop" && state.pageFlip) {
      if (els.btnNext.disabled) return;
      if (prefersReducedMotion()) {
        state.pageFlip.turnToNextPage();
        state.currentIndex = state.pageFlip.getCurrentPageIndex();
        syncUiForCurrentView();
      } else {
        state.pageFlip.flipNext("top");
      }
    } else if (state.mode === "mobile") {
      if (state.currentIndex < state.pages.length - 1) {
        goToPageIndex(state.currentIndex + 1);
      }
    }
  }

  function updateResponsiveMode() {
    if (state.pages.length === 0) return;
    const desiredMode = window.innerWidth < MOBILE_BREAKPOINT ? "mobile" : "desktop";
    if (desiredMode !== state.mode) {
      if (desiredMode === "mobile") {
        initMobileMode();
      } else {
        initDesktopMode();
      }
    } else if (state.mode === "desktop" && state.pageFlip) {
      state.pageFlip.update();
    }
  }

  function openLightbox(src, altText, triggerEl) {
    state.lastLightboxTrigger = triggerEl || document.activeElement;
    els.lightboxImg.src = src;
    els.lightboxImg.alt = altText;
    els.lightboxCaption.textContent = altText;
    els.lightbox.hidden = false;
    els.lightboxClose.focus();
  }

  function closeLightbox() {
    if (els.lightbox.hidden) return;
    els.lightbox.hidden = true;
    els.lightboxImg.src = "";
    if (state.lastLightboxTrigger && typeof state.lastLightboxTrigger.focus === "function") {
      state.lastLightboxTrigger.focus();
    }
    state.lastLightboxTrigger = null;
  }

  function isAudioPath(path) {
    const clean = path.split("?")[0].split("#")[0].toLowerCase();
    return AUDIO_EXTENSIONS.some((ext) => clean.endsWith(ext));
  }

  async function detectAudioFile(data) {
    const creditsPage = (data.pages || []).find((p) => p.type === "credits");
    const music = creditsPage && creditsPage.music ? creditsPage.music : null;

    if (music) {
      const explicitPath = music.file || music.src || (isNonEmpty(music.url) && isAudioPath(music.url) ? music.url : "");
      if (isNonEmpty(explicitPath)) {
        const normalized = explicitPath.startsWith("assets/") ? explicitPath : `assets/audio/${explicitPath}`;
        // 파일로 직접 열었을 때(file://)는 브라우저가 파일 확인 요청을 막으므로 그대로 신뢰한다.
        if (window.location.protocol === "file:") return normalized;
        try {
          const res = await fetch(normalized, { method: "HEAD" });
          if (res.ok) return normalized;
        } catch (_) {
          // Ignore and continue
        }
      }
    }

    // On local static servers (http.server, serve, etc.), inspect assets/audio/ directory listing without 404s.
    const isLocalHost = window.location.protocol !== "file:" && ["localhost", "127.0.0.1", ""].includes(window.location.hostname);
    if (isLocalHost) {
      try {
        const res = await fetch("assets/audio/");
        if (res.ok) {
          const html = await res.text();
          const doc = new DOMParser().parseFromString(html, "text/html");
          const links = Array.from(doc.querySelectorAll("a[href]"));
          for (const link of links) {
            const href = link.getAttribute("href") || "";
            if (isAudioPath(href)) {
              const fileName = href.split("/").pop();
              return `assets/audio/${fileName}`;
            }
          }
        }
      } catch (_) {
        // Ignore directory listing errors
      }
    }

    return null;
  }

  async function setupAudio(data) {
    const audioSrc = await detectAudioFile(data);
    if (!audioSrc) {
      els.audioControls.hidden = true;
      return;
    }

    els.bgmAudio.src = audioSrc;
    els.bgmAudio.volume = Number(els.audioVolume.value) || 0.5;
    els.audioControls.hidden = false;

    const updateToggleUi = (playing) => {
      els.audioToggle.setAttribute("aria-pressed", String(playing));
      els.audioToggle.setAttribute("aria-label", playing ? "배경음악 일시정지" : "배경음악 재생");
      els.audioToggle.querySelector(".audio-icon").innerHTML = playing ? "&#10074;&#10074;" : "&#9654;";
    };

    els.audioToggle.addEventListener("click", async () => {
      if (els.bgmAudio.paused) {
        try {
          await els.bgmAudio.play();
          updateToggleUi(true);
        } catch (_) {
          updateToggleUi(false);
        }
      } else {
        els.bgmAudio.pause();
        updateToggleUi(false);
      }
    });

    els.audioVolume.addEventListener("input", () => {
      els.bgmAudio.volume = Number(els.audioVolume.value);
    });

    els.bgmAudio.addEventListener("ended", () => updateToggleUi(false));
    els.bgmAudio.addEventListener("pause", () => updateToggleUi(false));
    els.bgmAudio.addEventListener("play", () => updateToggleUi(true));
  }

  function bindGlobalEvents() {
    els.btnCover.addEventListener("click", () => goToPageIndex(0));
    els.btnToc.addEventListener("click", () => {
      const tocIdx = state.pages.findIndex((p) => p.type === "toc");
      goToPageIndex(tocIdx >= 0 ? tocIdx : 1);
    });
    els.btnPrev.addEventListener("click", goPrev);
    els.btnNext.addEventListener("click", goNext);

    // Keyboard navigation
    document.addEventListener("keydown", (event) => {
      if (!els.lightbox.hidden) {
        if (event.key === "Escape") {
          event.preventDefault();
          closeLightbox();
        }
        return;
      }

      if (document.activeElement === els.audioVolume) {
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      }
    });

    // Mobile swipe gestures
    els.mobileViewport.addEventListener(
      "touchstart",
      (event) => {
        if (event.touches.length !== 1) return;
        state.touchStartX = event.touches[0].clientX;
        state.touchStartY = event.touches[0].clientY;
        state.touchDragging = true;
      },
      { passive: true }
    );

    els.mobileViewport.addEventListener(
      "touchend",
      (event) => {
        if (!state.touchDragging || state.touchStartX === null) return;
        const touch = event.changedTouches[0];
        const dx = touch.clientX - state.touchStartX;
        const dy = touch.clientY - state.touchStartY;
        state.touchDragging = false;
        state.touchStartX = null;
        state.touchStartY = null;

        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          if (dx < 0) {
            goNext();
          } else {
            goPrev();
          }
        }
      },
      { passive: true }
    );

    // Lightbox close handlers
    els.lightboxClose.addEventListener("click", closeLightbox);
    els.lightbox.addEventListener("click", (event) => {
      if (event.target && event.target.dataset.closeLightbox === "true") {
        closeLightbox();
      }
    });

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(updateResponsiveMode, 140);
    });

    if (typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", () => {
        if (state.mode === "desktop") {
          initDesktopMode();
        }
      });
    }
  }

  async function init() {
    bindGlobalEvents();

    try {
      let data;
      if (window.EBOOK_CONTENT && Array.isArray(window.EBOOK_CONTENT.pages)) {
        // content.js 를 쓰면 index.html 을 더블클릭해 파일로 열어도 동작한다.
        data = window.EBOOK_CONTENT;
      } else {
        const response = await fetch("content.json");
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        data = await response.json();
      }
      state.data = data;
      state.pages = Array.isArray(data.pages) ? data.pages : [];

      if (data.meta && isNonEmpty(data.meta.lang)) {
        document.documentElement.lang = data.meta.lang;
      }
      if (data.meta && isNonEmpty(data.meta.title)) {
        document.title = data.meta.title;
        els.topbarTitle.textContent = data.meta.title;
      }

      buildPageDots();
      updateResponsiveMode();
      await setupAudio(data);
    } catch (err) {
      els.flipbookStage.hidden = true;
      els.mobileStage.hidden = true;
      els.statusBanner.hidden = false;
      els.statusBanner.textContent =
        "보고서 내용(content.js)을 불러오지 못했습니다. 폴더의 content.js 파일이 index.html과 같은 위치에 있는지 확인해 주세요.";
      console.error("Failed to load content.json:", err);
    }
  }

  init();
})();
