// Runtime thiệp mẫu ZenLove: phong bì, đếm ngược, gallery, nhạc, RSVP, lời chúc.
// Bản chỉnh từ template/public/runtime/wedding-runtime.js: asset ở /zl/<id>/assets, gửi RSVP/lời chúc vào API của website.
(() => {
  'use strict';

  const dataNode = document.getElementById('wedding-template-data');
  let config = {};
  try {
    config = dataNode ? JSON.parse(dataNode.textContent || '{}') : {};
  } catch (error) {
    console.error('Wedding template config is invalid JSON.', error);
  }

  const templateId = config.templateId || '';
  const endpoints = config['x-webvl'] || {};
  // Khung xem trước trong admin (?editor=1): màn mở đầu tự mở nhanh để sửa được nội dung bên dưới
  const editorMode = new URLSearchParams(location.search).get('editor') === '1';
  const EDITOR_OPENING_MS = 1500;
  const OPENING_SCREEN_MS = 6000;
  const COVER_FALLBACK_MS = 1200;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timers = new Set();

  function localAsset(reference) {
    if (typeof reference !== 'string' || !reference) return '';
    if (reference.startsWith('/')) return reference;
    if (/^(?:https?:|data:|javascript:)/i.test(reference)) return '';
    const normalized = reference.replaceAll('\\', '/').replace(/^\.\//, '');
    if (normalized.split('/').includes('..')) return '';
    const relative = normalized.startsWith('assets/') ? normalized.slice(7) : normalized;
    return `/zl/${encodeURIComponent(templateId)}/assets/${relative.split('/').map(encodeURIComponent).join('/')}`;
  }

  function featureEnabled(name, fallback = true) {
    const value = config.features?.[name];
    if (typeof value === 'boolean') return value;
    if (value && typeof value.enabled === 'boolean') return value.enabled;
    return fallback;
  }

  function applySections() {
    if (!Array.isArray(config.sections)) return;
    for (const section of config.sections) {
      const id = section?.id || section?.type;
      if (!id) continue;
      for (const node of document.querySelectorAll(`[data-section-id="${CSS.escape(id)}"]`)) {
        node.hidden = section.enabled === false || section.visible === false;
      }
    }
  }

  function initializeRevealAnimations() {
    const elements = [...document.querySelectorAll('[data-wedding-reveal], [data-transition-key]')];
    if (!elements.length) return;
    const reveal = (element) => {
      element.classList.add('is-visible');
      if (element.style.opacity === '0') element.style.opacity = '1';
    };
    if (reducedMotion || !featureEnabled('animations')) {
      elements.forEach(reveal);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
      reveal(entry.target);
        observer.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    elements.forEach((element) => observer.observe(element));
  }

  function initializeInvitationScrolling() {
    const surfaces = [...document.querySelectorAll('[data-invitation-scroll]')];
    if (!surfaces.length) return;
    for (const surface of surfaces) {
      surface.style.overflowY = 'auto';
      surface.style.touchAction = 'pan-y';
    }

    const buttons = [...document.querySelectorAll('.zl-feed-nav-btn')];
    if (!buttons.length) return;
    const surface = surfaces.find((candidate) => candidate.scrollHeight > candidate.clientHeight) || surfaces[0];
    const maximum = () => Math.max(0, surface.scrollHeight - surface.clientHeight);
    const update = () => {
      buttons.forEach((button, index) => {
        const isUp = index % 2 === 0;
        button.disabled = isUp ? surface.scrollTop <= 1 : surface.scrollTop >= maximum() - 1;
      });
    };
    buttons.forEach((button, index) => {
      button.removeAttribute('disabled');
      button.addEventListener('click', () => {
        const direction = index % 2 === 0 ? -1 : 1;
        surface.scrollBy({
          top: direction * Math.max(320, surface.clientHeight * 0.85),
          behavior: reducedMotion ? 'auto' : 'smooth',
        });
      });
    });
    surface.addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update, { passive: true });
    requestAnimationFrame(update);
  }


  // Ảnh nền nhận theo biến CSS trong style ("var(--zl-media-0026, …)") – không đổi khi ảnh được thay bằng ảnh album, nên số
  // thứ tự background-NNNN (khoá của vị trí/ẩn ảnh đã lưu) giữ nguyên; mẫu không dùng biến thì so URL
  function installBackgroundMediaMarkers(nextConfig = config) {
    const media = nextConfig.extensions?.['x-source-media'];
    if (!media || typeof media !== 'object') return;
    const backgrounds = Object.entries(media)
      .filter(([, entry]) => entry?.kind === 'background' && typeof entry.src === 'string')
      .map(([id, entry]) => ({ id, source: /^(?:\/|https?:)/.test(entry.src) ? entry.src : `/${entry.src.replace(/^\.\//, '')}` }));
    if (!backgrounds.length) return;
    let counter = 0;
    for (const element of document.body.querySelectorAll('*')) {
      if (element.hasAttribute('data-wedding-media-instance')) continue;
      const variable = /var\(--zl-((?:bg-)?media-\d+)/.exec(element.getAttribute('style') || '')?.[1];
      let match = variable && media[variable]?.kind === 'background' ? { id: variable } : null;
      if (!match) {
        const style = getComputedStyle(element);
        let value = `${style.backgroundImage} ${style.maskImage} ${style.webkitMaskImage || ''}`;
        if (!value.includes('url(')) continue;
        try { value = decodeURIComponent(value); } catch { /* Keep the browser-normalized value. */ }
        match = backgrounds.find((entry) => value.includes(entry.source));
      }
      if (!match) continue;
      counter += 1;
      element.dataset.weddingMediaId = match.id;
      element.dataset.weddingMediaInstance = `background-${String(counter).padStart(4, '0')}`;
      element.dataset.weddingMediaPath = `extensions.x-source-media.${match.id}.src`;
    }
  }

  function applyImageEditorState(nextConfig = config) {
    const media = nextConfig.extensions?.['x-source-media'];
    const editor = nextConfig.extensions?.['x-image-editor'];
    const items = editor && typeof editor === 'object' ? editor.items : null;
    if (!media || typeof media !== 'object') return;

    for (const element of document.querySelectorAll('[data-wedding-media-id]')) {
      const entry = media[element.dataset.weddingMediaId];
      if (entry?.src && element instanceof HTMLImageElement) element.src = localAsset(entry.src);
    }
    if (!items || typeof items !== 'object') return;

    for (const [instanceId, item] of Object.entries(items)) {
      if (!item || typeof item !== 'object') continue;
      let element = document.querySelector(`[data-wedding-media-instance="${CSS.escape(instanceId)}"]`);
      if (!element && item.added === true && item.mediaId && media[item.mediaId]?.src) {
        element = document.createElement('img');
        element.dataset.weddingMediaInstance = instanceId;
        element.dataset.weddingMediaId = item.mediaId;
        element.alt = item.alt || '';
        element.src = localAsset(media[item.mediaId].src);
        element.className = 'wedding-runtime-added-image';
        const reference = item.afterInstanceId
          ? document.querySelector(`[data-wedding-media-instance="${CSS.escape(item.afterInstanceId)}"]`)
          : null;
        if (String(nextConfig.extensions?.['x-source-engine']).toUpperCase() === 'CANVAS') {
          (document.querySelector('[data-invitation-scroll] > *')
            || document.querySelector('[data-invitation-scroll]')
            || document.body).append(element);
          element.style.position = 'absolute';
          element.style.zIndex = String(item.zIndex || 1000);
        } else if (reference?.parentElement) reference.after(element);
        else (document.querySelector('[data-wedding-gallery]') || document.body).append(element);
      }
      if (!element) continue;
      const target = String(nextConfig.extensions?.['x-source-engine']).toUpperCase() === 'CANVAS'
        ? element.closest('[data-node-id]') || element
        : element;
      target.hidden = item.hidden === true;
      if (Number.isFinite(item.x) || Number.isFinite(item.y)) {
        target.style.translate = `${Number(item.x) || 0}px ${Number(item.y) || 0}px`;
        // Mốc kéo ảnh của khung sửa (editor-bridge.js) – kéo tiếp từ vị trí đã lưu, không nhảy về chỗ cũ
        target.dataset.weddingImageX = String(Number(item.x) || 0);
        target.dataset.weddingImageY = String(Number(item.y) || 0);
      }
      if (Number.isFinite(item.width) && item.width > 0) target.style.width = `${item.width}px`;
      if (Number.isFinite(item.height) && item.height > 0) target.style.height = `${item.height}px`;
      if (Number.isFinite(item.order)) target.dataset.weddingImageOrder = String(item.order);
    }

    const orderedParents = new Set();
    for (const element of document.querySelectorAll('[data-wedding-image-order]')) {
      if (element.parentElement) orderedParents.add(element.parentElement);
    }
    for (const parent of orderedParents) {
      [...parent.children]
        .filter((child) => child.hasAttribute('data-wedding-image-order'))
        .sort((left, right) => Number(left.dataset.weddingImageOrder) - Number(right.dataset.weddingImageOrder))
        .forEach((child) => parent.append(child));
    }
  }

  function musicSource() {
    const music = config.media?.backgroundMusic || config.media?.music || config.music;
    if (typeof music === 'string') return music;
    return music?.src || music?.path || music?.file || '';
  }

  const MUSIC_LOGO = '/zl/music-logo.svg';

  /** Thay biểu tượng nhạc của mẫu (ảnh đĩa nhạc, vạch sóng, ♪) bằng logo Ngọc Xinh; giữ vị trí/kích thước nút của mẫu */
  function brandMusicButton(button) {
    const image = button.querySelector('img');
    if (image) {
      image.src = MUSIC_LOGO;
      image.removeAttribute('srcset');
      for (const name of ['data-wedding-media-id', 'data-wedding-media-instance', 'data-wedding-media-path']) image.removeAttribute(name);
      image.classList.add('zl-music-logo');
    } else {
      button.replaceChildren(create('img', { src: MUSIC_LOGO, alt: '', class: 'zl-music-logo', 'aria-hidden': 'true' }));
    }
    button.classList.add('zl-music-brand');
  }

  function initializeMusic() {
    if (!featureEnabled('music')) return { play: () => {} };
    let audio = document.querySelector('audio[data-wedding-music]');
    const source = musicSource();
    if (!audio && source) {
      audio = document.createElement('audio');
      audio.dataset.weddingMusic = '';
      audio.preload = 'metadata';
      audio.src = localAsset(source);
      audio.loop = config.features?.music?.loop !== false;
      document.body.append(audio);
    }
    if (!audio) return { play: () => {} };

    const volume = Number(config.features?.music?.volume ?? 0.8);
    audio.loop = config.features?.music?.loop !== false;
    audio.volume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume > 1 ? volume / 100 : volume)) : 0.8;
    const buttons = [...document.querySelectorAll('[data-wedding-music-toggle]')];
    if (buttons.length === 0) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.weddingMusicToggle = '';
      button.className = 'wedding-runtime-music-toggle';
      button.setAttribute('aria-label', 'Bật nhạc nền');
      button.title = 'Nhạc nền';
      document.body.append(button);
      buttons.push(button);
    }
    // Nút nhạc của mọi mẫu dùng logo Ngọc Xinh (quay khi đang phát)
    buttons.forEach(brandMusicButton);
    const updateButtons = () => buttons.forEach((button) => {
      button.setAttribute('aria-pressed', String(!audio.paused));
      button.setAttribute('aria-label', audio.paused ? 'Bật nhạc nền' : 'Tắt nhạc nền');
      button.classList.toggle('is-playing', !audio.paused);
    });
    const play = () => audio.play().then(updateButtons).catch(() => updateButtons());
    for (const button of buttons) {
      button.addEventListener('click', () => {
        if (audio.paused) play();
        else audio.pause();
      });
    }
    audio.addEventListener('play', updateButtons);
    audio.addEventListener('pause', updateButtons);
    updateButtons();
    return {
      play,
      onOpen: config.features?.music?.autoplay === true ? play : () => {},
    };
  }

  function initializeEnvelope(music) {
    // Màn che = phong bì, hoặc khối cửa/ảnh bìa chứa nút mở (không lấy nút đầu tiên: có nút data-wedding-open không phải màn che)
    const envelope = document.querySelector('[data-wedding-envelope]')
      || [...document.querySelectorAll('[data-wedding-open], [data-wedding-envelope-open]')]
        .map((trigger) => trigger.closest('.door-opening-root, .photo-cover-root, .invitation-cover, .envelope'))
        .find(Boolean);
    if (!envelope || !featureEnabled('envelope')) return () => {};
    envelope.classList.remove('open');
    document.body.classList.add('wedding-envelope-locked');
    lockScroll('envelope');
    let opened = false;
    const open = () => {
      if (opened) return;
      opened = true;
      envelope.classList.add('is-open');
      envelope.classList.add('open');
      document.body.classList.remove('wedding-envelope-locked');
      unlockScroll('envelope');
      document.body.classList.add('wedding-envelope-open');
      // Lớp phủ mờ (position: fixed) bao quanh phong bì – JS ZenLove vốn gỡ nó, ở đây ẩn cùng phong bì
      for (let node = envelope.parentElement; node && !node.classList.contains('zl-feed-card'); node = node.parentElement) {
        if (getComputedStyle(node).position === 'fixed') node.classList.add('zl-opening-done');
      }
      music.onOpen?.();
      document.dispatchEvent(new CustomEvent('wedding:opened'));
      envelope.addEventListener('transitionend', () => { envelope.hidden = true; }, { once: true });
      // Màn che không có transition (CSS mở cửa/ảnh bìa chạy bằng JS ZenLove) → tự ẩn sau hiệu ứng
      setTimeout(() => envelope.classList.add('zl-opening-done'), COVER_FALLBACK_MS);
    };
    const triggers = envelope.querySelectorAll('[data-wedding-open], [data-wedding-envelope-open]');
    triggers.forEach((trigger) => trigger.removeAttribute('disabled'));
    // Chạm bất kỳ đâu trên màn che cũng mở (có mẫu lớp chữ đè lên nút "Xem thiệp" nên bấm nút không tới)
    [...triggers, envelope].forEach((trigger) => trigger.addEventListener('click', open, { once: true }));
    if (config.features?.envelope?.autoOpen === true) setTimeout(open, 0);
    else if (editorMode) setTimeout(open, EDITOR_OPENING_MS);
    return open;
  }

  // Màn mở đầu của mẫu FORM (.mc-opening…): JS ZenLove chạy chữ rồi gỡ, hoặc gỡ khi bấm SKIP.
  // Ở đây: bấm SKIP hoặc hết thời gian → ẩn; cú chạm SKIP bật luôn nhạc nền.
  function initializeOpeningScreen(music) {
    const skip = document.querySelector('.mc-opening-skip-btn');
    const screen = skip?.closest('[class*="mc-opening"]:not(.mc-opening-skip-btn)');
    if (!screen) return () => {};
    lockScroll('opening');
    let done = false;
    const close = () => {
      if (done) return;
      done = true;
      screen.classList.add('zl-opening-done');
      unlockScroll('opening');
      document.dispatchEvent(new CustomEvent('wedding:opened'));
    };
    skip.addEventListener('click', (event) => {
      if (document.documentElement.classList.contains('wedding-preview-editor')) return;
      event.preventDefault();
      music.play?.();
      close();
    });
    setTimeout(close, editorMode ? EDITOR_OPENING_MS : OPENING_SCREEN_MS);
    return close;
  }

  // Màn chào của studio (mọi mẫu): "Trân trọng kính mời <tên khách>" – bấm "Mở thiệp" thì mở luôn màn mở riêng của mẫu.
  // Khung sửa admin: tự đóng như màn mở đầu; window.__zlShowIntro(intro) hiện lại theo nội dung đang sửa.
  function initializeIntro(music, openTemplate) {
    let overlay = null;
    let current = endpoints.intro || null;
    const close = () => {
      if (!overlay) return;
      const node = overlay;
      overlay = null;
      node.classList.add('is-closing');
      unlockScroll('intro');
      setTimeout(() => node.remove(), reducedMotion ? 0 : 600);
    };
    const show = (intro) => {
      overlay?.remove();
      overlay = null;
      unlockScroll('intro');
      if (!intro || intro.enabled === false) return;
      const style = ['classic', 'light', 'photo'].includes(intro.style) ? intro.style : 'classic';
      const node = create('div', { class: `zl-intro zl-intro--${style}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': intro.title || 'Lời mời' });
      if (style === 'photo' && intro.photo) node.style.setProperty('--zl-intro-photo', `url("${String(intro.photo).replace(/["\\]/g, '')}")`);
      const card = create('div', { class: 'zl-intro-card' });
      card.append(create('img', { class: 'zl-intro-logo', src: '/zl/music-logo.svg', alt: 'Ngọc Xinh Studio' }));
      if (intro.title) card.append(create('p', { class: 'zl-intro-title' }, intro.title));
      card.append(create('p', { class: 'zl-intro-guest' }, intro.guest || 'Quý khách'));
      if (intro.message) card.append(create('p', { class: 'zl-intro-message' }, intro.message));
      if (intro.couple) card.append(create('p', { class: 'zl-intro-couple' }, intro.couple));
      if (intro.date) card.append(create('p', { class: 'zl-intro-date' }, intro.date));
      const button = create('button', { type: 'button', class: 'zl-intro-open' }, intro.button || 'Mở thiệp');
      button.addEventListener('click', () => {
        music.play?.();
        close();
        openTemplate();
      });
      card.append(button);
      node.append(card);
      document.body.append(node);
      overlay = node;
      lockScroll('intro');
    };
    window.__zlShowIntro = (intro) => {
      current = { ...current, ...intro };
      show(current);
    };
    show(current);
    if (editorMode && overlay) setTimeout(close, EDITOR_OPENING_MS);
  }

  // Dòng ghi công cuối thiệp (mọi mẫu): phần tử cuối của khung cuộn
  function initializeStudioFooter() {
    if (document.querySelector('.zl-studio-footer')) return;
    const scroller = document.querySelector('[data-invitation-scroll]') || document.querySelector('.zl-feed-card') || document.body;
    const footer = create('footer', { class: 'zl-studio-footer' });
    const link = create('a', { href: 'https://ngocxinh.com', target: '_blank', rel: 'noopener' });
    link.append(create('img', { src: '/zl/music-logo.svg', alt: '', 'aria-hidden': 'true' }), create('span', {}, 'Ngọc Xinh Studio'));
    footer.append(create('span', { class: 'zl-studio-footer-note' }, 'Thiệp cưới online thực hiện bởi'), link);
    scroller.append(footer);
  }

  function countdownTarget(node) {
    if (node.dataset.target) return node.dataset.target;
    const eventId = node.dataset.eventId || config.features?.countdown?.targetEventId;
    const event = Array.isArray(config.events)
      ? config.events.find((candidate) => !eventId || candidate.id === eventId)
      : undefined;
    return event?.startsAt || event?.startAt || event?.dateTime || event?.date || '';
  }

  const countdownTimers = new Set();
  function initializeCountdowns() {
    countdownTimers.forEach((timer) => { clearInterval(timer); timers.delete(timer); });
    countdownTimers.clear();
    if (!featureEnabled('countdown')) return;
    for (const node of document.querySelectorAll('[data-wedding-countdown]')) {
      const target = Date.parse(countdownTarget(node));
      if (!Number.isFinite(target)) continue;
      const update = () => {
        const remaining = Math.max(0, target - Date.now());
        const values = {
          days: Math.floor(remaining / 86_400_000),
          hours: Math.floor(remaining / 3_600_000) % 24,
          minutes: Math.floor(remaining / 60_000) % 60,
          seconds: Math.floor(remaining / 1_000) % 60,
        };
        let populated = false;
        for (const [unit, value] of Object.entries(values)) {
          // Một ô cho cả số, hoặc đồng hồ lật: mỗi cột một chữ số, trong cột có ô "hiện" + ô "lật" cùng chữ số
          // (ô cùng phần tử cha = cùng cột). Số dài hơn số cột → phần dư dồn vào cột đầu.
          const outputs = [...node.querySelectorAll(`[data-countdown-unit="${unit}"], [data-unit="${unit}"]`)];
          if (!outputs.length) continue;
          const columns = [];
          for (const output of outputs) {
            const column = columns.find((candidate) => candidate[0].parentElement === output.parentElement);
            if (column) column.push(output);
            else columns.push([output]);
          }
          const text = String(value).padStart(Math.max(columns.length, unit === 'days' ? 1 : 2), '0');
          const extra = text.length - columns.length;
          columns.forEach((column, index) => {
            const digits = index === 0 ? text.slice(0, extra + 1) : text[extra + index];
            column.forEach((output) => { output.textContent = digits; });
          });
          populated = true;
        }
        // Khối chỉ có chữ (không có ô con) mới ghi cả dòng; khối thiết kế không nhận ra đơn vị thì giữ nguyên
        if (!populated && !node.firstElementChild) node.textContent = `${values.days} ngày ${String(values.hours).padStart(2, '0')}:${String(values.minutes).padStart(2, '0')}:${String(values.seconds).padStart(2, '0')}`;
        if (remaining === 0) {
          clearInterval(interval);
          timers.delete(interval);
          countdownTimers.delete(interval);
          node.dispatchEvent(new CustomEvent('wedding:countdown-complete'));
        }
      };
      const interval = setInterval(update, 1_000);
      timers.add(interval);
      countdownTimers.add(interval);
      update();
    }
  }
  // Khung sửa trong admin đổi ngày giờ sự kiện (editor-bridge.js "draft-events") → đếm ngược theo ngày mới
  window.__zlSetEvents = (events) => {
    if (!Array.isArray(events)) return;
    config.events = events;
    config.features = { ...config.features, countdown: { ...config.features?.countdown, targetEventId: events[0]?.id } };
    initializeCountdowns();
  };

  // ---------- Ảnh: khối chuyển ảnh, lưới "Xem thêm", carousel, xem ảnh lớn ----------
  // JS ZenLove (không còn) vốn chạy các khối này; bản chụp chỉ có 1–2 slide → dựng lại theo toàn bộ ảnh album của thiệp
  // (endpoints.gallery), chưa có album thì dùng ảnh mẫu trong khối.

  const AUTOPLAY_MS = 4000;
  const isEditing = () => document.documentElement.classList.contains('wedding-preview-editor');
  const albumPhotos = () => (Array.isArray(endpoints.gallery) ? endpoints.gallery.filter((src) => typeof src === 'string' && src) : []);

  /** Ảnh của một phần tử: <img> hoặc ảnh nền CSS */
  function sourceOf(element) {
    if (!element) return '';
    if (element instanceof HTMLImageElement) return element.currentSrc || element.src || '';
    const image = element.querySelector('img');
    const background = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(element).backgroundImage || '')?.[1];
    return background || (image ? image.currentSrc || image.src : '') || '';
  }
  const unique = (list) => [...new Set(list.filter(Boolean))];

  /** Bản sao ô ảnh để thêm ảnh: bỏ dấu sửa ảnh của khung admin (mỗi ô sửa được phải có mã riêng) */
  function cleanClone(node) {
    const copy = node.cloneNode(true);
    for (const element of [copy, ...copy.querySelectorAll('*')]) {
      for (const name of ['data-wedding-media-id', 'data-wedding-media-instance', 'data-wedding-media-path', 'data-wedding-edit-attrs', 'data-node-id']) element.removeAttribute(name);
    }
    return copy;
  }

  function setPhoto(element, src) {
    for (const image of element.matches('img') ? [element] : element.querySelectorAll('img')) {
      image.src = src;
      image.removeAttribute('srcset');
    }
    if (!element.matches('img') && element.style.backgroundImage) element.style.backgroundImage = `url("${src.replaceAll('"', '%22')}")`;
  }

  let lightbox = null;
  /** Xem ảnh lớn: vuốt/phím trái phải để chuyển */
  function openLightbox(list, start = 0) {
    if (!list.length || isEditing()) return;
    if (!lightbox) {
      lightbox = create('dialog', { class: 'wedding-runtime-lightbox zl-lightbox', 'aria-label': 'Xem ảnh' });
      lightbox.innerHTML = '<button type="button" data-lightbox-close aria-label="Đóng">×</button><button type="button" data-lightbox-previous aria-label="Ảnh trước">‹</button><img alt=""><button type="button" data-lightbox-next aria-label="Ảnh kế tiếp">›</button><p class="zl-lightbox-count"></p>';
      lightbox.querySelector('[data-lightbox-close]').addEventListener('click', () => lightbox.close());
      lightbox.querySelector('[data-lightbox-previous]').addEventListener('click', () => lightbox.step(-1));
      lightbox.querySelector('[data-lightbox-next]').addEventListener('click', () => lightbox.step(1));
      lightbox.addEventListener('click', (event) => { if (event.target === lightbox) lightbox.close(); });
      lightbox.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowLeft') lightbox.step(-1);
        if (event.key === 'ArrowRight') lightbox.step(1);
      });
      swipeable(lightbox.querySelector('img'), (direction) => lightbox.step(direction));
      document.body.append(lightbox);
    }
    let index = start;
    lightbox.step = (step = 0) => {
      index = (index + step + list.length) % list.length;
      lightbox.querySelector('img').src = list[index];
      lightbox.querySelector('.zl-lightbox-count').textContent = list.length > 1 ? `${index + 1} / ${list.length}` : '';
    };
    lightbox.step();
    if (!lightbox.open) lightbox.showModal();
  }

  /** Vuốt ngang trên phần tử → onSwipe(-1 | 1); trả về hàm cho biết vừa vuốt (để không tính là bấm) */
  function swipeable(element, onSwipe) {
    let start = null;
    let swiped = false;
    element.style.touchAction = 'pan-y';
    element.addEventListener('pointerdown', (event) => { start = { x: event.clientX, y: event.clientY }; swiped = false; });
    element.addEventListener('pointerup', (event) => {
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      start = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        swiped = true;
        onSwipe(dx < 0 ? 1 : -1);
      }
    });
    element.addEventListener('pointercancel', () => { start = null; });
    return () => swiped;
  }

  /** Tự chuyển ảnh; dừng khi khách tự chuyển, chạy lại sau một lúc. Không chạy trong khung sửa của admin */
  function autoplay(step) {
    if (editorMode || reducedMotion) return () => {};
    let timer = setInterval(step, AUTOPLAY_MS);
    timers.add(timer);
    return () => {
      clearInterval(timer);
      timers.delete(timer);
      timer = setInterval(step, AUTOPLAY_MS * 2);
      timers.add(timer);
    };
  }

  /** Swiper (mẫu FORM): slide ảnh + nút ‹ › + hàng ảnh nhỏ (thumb-grid) */
  function initializeSwipers() {
    for (const swiper of document.querySelectorAll('.swiper')) {
      const wrapper = swiper.querySelector(':scope > .swiper-wrapper');
      const slides = wrapper ? [...wrapper.children].filter((slide) => slide.classList.contains('swiper-slide')) : [];
      // Swiper lời chúc (giấy note) không phải ảnh
      if (!slides.length || !slides.every((slide) => slide.querySelector('img'))) continue;
      const box = swiper.parentElement;
      const thumbs = [...(box.querySelector('.thumb-grid')?.children || [])];
      const photos = albumPhotos().length ? albumPhotos() : unique([...slides, ...thumbs].map(sourceOf));
      if (!photos.length) continue;
      photos.forEach((src, i) => {
        const slide = slides[i] || cleanClone(slides[0]);
        slide.classList.remove('swiper-slide-active', 'swiper-slide-next', 'swiper-slide-prev', 'swiper-slide-visible', 'swiper-slide-fully-visible');
        Object.assign(slide.style, { left: '', width: '100%', flex: '0 0 100%' });
        setPhoto(slide, src);
        if (!slide.parentElement) wrapper.append(slide);
      });
      slides.slice(photos.length).forEach((slide) => slide.remove());
      Object.assign(wrapper.style, { display: 'flex', transition: 'transform .45s ease', transform: 'translate3d(0,0,0)' });
      swiper.style.overflow = 'hidden';

      const thumbGrid = box.querySelector('.thumb-grid');
      if (thumbGrid && thumbs.length) {
        photos.forEach((src, i) => {
          const thumb = thumbs[i] || cleanClone(thumbs[0]);
          setPhoto(thumb, src);
          if (!thumb.parentElement) thumbGrid.append(thumb);
          thumb.addEventListener('click', () => { go(i); pause(); });
        });
        thumbs.slice(photos.length).forEach((thumb) => thumb.remove());
      }
      let index = 0;
      function go(next) {
        index = (next + photos.length) % photos.length;
        wrapper.style.transform = `translate3d(${-index * 100}%,0,0)`;
        [...(thumbGrid?.children || [])].forEach((thumb, i) => thumb.classList.toggle('active', i === index));
      }
      const pause = autoplay(() => go(index + 1));
      box.querySelectorAll('.swiper-button-prev-custom, .swiper-button-prev').forEach((button) => button.addEventListener('click', () => { go(index - 1); pause(); }));
      box.querySelectorAll('.swiper-button-next-custom, .swiper-button-next').forEach((button) => button.addEventListener('click', () => { go(index + 1); pause(); }));
      const wasSwiped = swipeable(swiper, (direction) => { go(index + direction); pause(); });
      swiper.addEventListener('click', (event) => {
        if (wasSwiped() || !event.target.closest('.swiper-slide')) return;
        openLightbox(photos, index);
      });
    }
  }

  /** Lưới ảnh có nút "Xem thêm" (mẫu FORM): ô ảnh theo album, bấm "Xem thêm" mở hết lưới, bấm ô xem ảnh lớn */
  function initializeGrids() {
    for (const grid of document.querySelectorAll('.mc-gallery-grid')) {
      const items = [...grid.children].filter((item) => item.classList.contains('mc-gallery-grid-item'));
      if (!items.length) continue;
      const album = albumPhotos();
      if (album.length) {
        album.forEach((src, i) => {
          const item = items[i] || cleanClone(items[0]);
          setPhoto(item, src);
          if (!item.parentElement) grid.append(item);
        });
        items.slice(album.length).forEach((item) => item.remove());
      }
      const cells = [...grid.children].filter((item) => item.classList.contains('mc-gallery-grid-item'));
      const photos = cells.map(sourceOf);
      cells.forEach((cell, i) => {
        cell.style.cursor = 'zoom-in';
        cell.addEventListener('click', () => openLightbox(photos, i));
      });
      const more = grid.parentElement?.querySelector('.more-btn-wrap');
      if (!more) continue;
      const expand = () => {
        grid.style.height = 'auto';
        grid.classList.remove('multiple');
        more.hidden = true;
      };
      // Lưới đã đủ chỗ cho mọi ảnh → không cần nút
      requestAnimationFrame(() => { if (grid.scrollHeight <= grid.clientHeight + 4) expand(); });
      more.querySelector('.more-btn')?.addEventListener('click', expand);
      more.style.cursor = 'pointer';
    }
  }

  /** Carousel mẫu CANVAS: các lớp ảnh chồng nhau (đều mờ trong bản chụp) → lần lượt hiện từng ảnh */
  function initializeCarousels() {
    for (const carousel of document.querySelectorAll('.carousel-component')) {
      const stage = carousel.querySelector('.relative.overflow-hidden') || carousel.querySelector('.relative');
      let layers = stage ? [...stage.children].filter((layer) => layer.querySelector('img')) : [];
      if (!layers.length) continue;
      const album = albumPhotos();
      if (album.length) {
        album.forEach((src, i) => {
          const layer = layers[i] || cleanClone(layers[0]);
          setPhoto(layer, src);
          if (!layer.parentElement) stage.append(layer);
        });
        layers.slice(album.length).forEach((layer) => layer.remove());
        layers = [...stage.children].filter((layer) => layer.querySelector('img'));
      }
      const photos = layers.map(sourceOf);
      let index = 0;
      const show = (next) => {
        index = (next + layers.length) % layers.length;
        layers.forEach((layer, i) => {
          Object.assign(layer.style, { animation: 'none', transition: 'opacity .9s ease', opacity: i === index ? '1' : '0', pointerEvents: i === index ? 'auto' : 'none' });
        });
      };
      show(0);
      const pause = autoplay(() => show(index + 1));
      const wasSwiped = swipeable(carousel, (direction) => { show(index + direction); pause(); });
      carousel.addEventListener('click', () => { if (!wasSwiped()) openLightbox(photos, index); });
    }
  }

  /** Ảnh trong các khối gallery khác (ảnh tĩnh): bấm xem ảnh lớn cùng các ảnh trong khối */
  function initializeGalleryImages() {
    for (const section of document.querySelectorAll('[data-wedding-gallery]')) {
      if (section.parentElement?.closest('[data-wedding-gallery]')) continue;
      const images = [...section.querySelectorAll('img')].filter((image) => !image.closest('.swiper, .mc-gallery-grid, .carousel-component') && image.offsetParent);
      const photos = images.map(sourceOf);
      images.forEach((image, i) => {
        image.style.cursor = 'zoom-in';
        image.addEventListener('click', () => openLightbox(photos, i));
      });
    }
  }

  // ---------- Câu chuyện dạng trang, dòng thời gian cuộn ngang ----------

  /** Câu chuyện nhiều trang (bìa + các trang ẩn): nút trên bìa mở trang 1, nút trong trang chuyển trang */
  function initializeStorySlides() {
    for (const wrap of document.querySelectorAll('.slide-wrap')) {
      const cover = wrap.querySelector(':scope > .slide');
      const pages = [...wrap.querySelectorAll(':scope > .content-slide')];
      if (!cover || !pages.length) continue;
      const show = (n) => {
        cover.style.display = n < 0 ? '' : 'none';
        pages.forEach((page, i) => { page.style.display = i === n ? '' : 'none'; });
      };
      cover.querySelector('.action-button')?.addEventListener('click', () => show(0));
      pages.forEach((page, i) => {
        const buttons = [...page.querySelectorAll('.nav-button')];
        buttons.forEach((button, k) => {
          const back = buttons.length > 1 ? k === 0 : /prev|trước|back/i.test(button.getAttribute('aria-label') || '');
          button.addEventListener('click', () => show(back ? i - 1 : i + 1 >= pages.length ? -1 : i + 1));
        });
      });
    }
    for (const arrow of document.querySelectorAll('.scroll-arrow')) {
      const strip = arrow.parentElement?.querySelector('.timeline-scroll') || document.querySelector('.timeline-scroll');
      if (strip) arrow.addEventListener('click', () => strip.scrollBy({ left: strip.clientWidth * 0.8, behavior: reducedMotion ? 'auto' : 'smooth' }));
    }
  }

  // ---------- Quà mừng: tài khoản Nhà trai/Nhà gái, sao chép, mã QR ----------

  let toastTimer = 0;
  function toast(text) {
    let node = document.querySelector('.zl-toast');
    if (!node) {
      node = create('p', { class: 'zl-toast', role: 'status' });
      document.body.append(node);
    }
    node.textContent = text;
    node.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('is-on'), 1800);
  }

  async function copyText(text) {
    const value = String(text || '').trim();
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = create('textarea', { readonly: true });
      area.value = value;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    toast(`Đã sao chép: ${value}`);
  }

  function initializeGifts() {
    for (const head of document.querySelectorAll('.mc-account-accordion .list-head')) {
      const list = head.parentElement?.querySelector('.item-list');
      head.addEventListener('click', () => {
        if (isEditing()) return;
        const open = !list?.classList.contains('on');
        list?.classList.toggle('on', open);
        head.classList.toggle('on', open);
        head.setAttribute('aria-expanded', String(open));
      });
    }
    for (const button of document.querySelectorAll('.mc-account-accordion button.account, .mc-account-accordion button.holder')) {
      button.addEventListener('click', () => {
        if (isEditing()) return;
        const item = button.closest('.item') || button;
        copyText(button.classList.contains('holder') ? button.textContent : item.querySelector('.nmb')?.textContent || button.textContent);
      });
    }
    // Ảnh QR ngân hàng admin tải lên: hiện trong mục tài khoản của từng bên, ẩn dòng tài khoản mẫu (số 000…)
    const qr = giftQr();
    document.querySelectorAll('.mc-account-accordion .list-wrap').forEach((wrap, index) => {
      const label = wrap.querySelector('.list-head')?.textContent || '';
      const side = /gái|bride/i.test(label) ? 'bride' : /trai|groom/i.test(label) ? 'groom' : index ? 'bride' : 'groom';
      const list = wrap.querySelector('.item-list');
      if (!qr[side] || !list) return;
      for (const item of list.querySelectorAll('.item')) {
        if (/^[0\s]*$/.test(item.querySelector('.nmb')?.textContent || '')) item.hidden = true;
      }
      const row = create('li', { class: 'item zl-gift-qr-item' });
      const image = create('img', { src: qr[side], alt: `Mã QR mừng cưới ${side === 'groom' ? 'nhà trai' : 'nhà gái'}`, class: 'zl-gift-qr' });
      image.addEventListener('click', () => openLightbox([qr[side]]));
      row.append(image);
      list.prepend(row);
    });
    // Hộp mã QR (mẫu CANVAS): ảnh QR đã tải (hộp 1 nhà trai, hộp 2 nhà gái); bấm xem mã lớn để quét.
    // Mẫu chỉ có 1 hộp mà thiệp có cả 2 mã → hộp hiện mã nhà trai, bấm mở hộp quà có đủ 2 mã kèm nhãn
    const codes = [qr.groom, qr.bride].filter(Boolean);
    const boxes = document.querySelectorAll('.gift-qr-box-component');
    boxes.forEach((box, index) => {
      const holder = box.querySelector('[style*="background-image"]');
      const code = codes[index] || codes[0];
      if (code && holder) holder.style.backgroundImage = `url("${code}")`;
      box.addEventListener('click', () => {
        if (boxes.length < codes.length) return giftDialog();
        const src = sourceOf(holder || box);
        if (src) openLightbox([src]);
      });
    });
    // Nút "Gửi quà mừng cưới": thông tin/QR admin nhập; chưa có gì thì ẩn nút
    const gift = typeof endpoints.gift === 'string' ? endpoints.gift.trim() : '';
    for (const button of document.querySelectorAll('[data-zl-open="gift"]')) if (!gift && !codes.length) button.hidden = true;
  }

  function giftQr() {
    const value = endpoints.giftQr || {};
    const clean = (src) => (typeof src === 'string' && /^\/api\/qr\//.test(src) ? src : null);
    return { groom: clean(value.groom), bride: clean(value.bride) };
  }

  // Nút "Gửi quà mừng (cưới)" của mẫu CANVAS có khi chỉ là ô chữ tô nền (cursor: default) nên lúc nhập mẫu
  // không được gắn data-zl-open → nhận theo chữ đang hiện (sau khi đổ dữ liệu / sửa tay) và gắn hành động
  function markGiftButtons() {
    for (const box of document.querySelectorAll('.text-box-component[data-node-id]')) {
      if (box.closest('[data-zl-open], form') || box.querySelector('[data-zl-open]')) continue;
      if (!/^gửi quà mừng( cưới)?$/i.test(box.textContent.replace(/\s+/g, ' ').trim())) continue;
      box.dataset.zlOpen = 'gift';
      box.style.cursor = 'pointer';
    }
  }

  function giftDialog() {
    const gift = typeof endpoints.gift === 'string' ? endpoints.gift.trim() : '';
    const qr = giftQr();
    if (isEditing() || (!gift && !qr.groom && !qr.bride)) return;
    openDialog('Thông tin mừng cưới', (dialog) => {
      const codes = create('div', { class: 'zl-gift-codes' });
      for (const [side, label] of [['groom', 'Nhà trai'], ['bride', 'Nhà gái']]) {
        if (!qr[side]) continue;
        const figure = create('figure', { class: 'zl-gift-code' });
        figure.append(create('img', { src: qr[side], alt: `Mã QR ${label}` }), create('figcaption', {}, label));
        codes.append(figure);
      }
      if (codes.children.length) dialog.append(codes);
      const list = create('div', { class: 'zl-gift' });
      for (const line of gift.split('\n').filter((l) => l.trim())) {
        const row = create('p', {}, line);
        // Số tài khoản trong dòng → bấm để sao chép
        const number = /\d[\d\s.-]{5,}\d/.exec(line)?.[0];
        if (number) {
          const copy = create('button', { type: 'button', class: 'zl-copy' }, 'Sao chép');
          copy.addEventListener('click', () => copyText(number.replace(/[\s.-]/g, '')));
          row.append(' ', copy);
        }
        list.append(row);
      }
      dialog.append(list);
    });
  }

  // ---------- Bản đồ, thêm vào lịch ----------

  const mapQueries = () => (Array.isArray(endpoints.maps) ? endpoints.maps : []);
  function eventPlace() {
    const venue = (Array.isArray(config.events) ? config.events[0] : null)?.venue || {};
    // Sự kiện có toạ độ (chọn từ gợi ý địa chỉ) → tìm theo "lat,lng" cho đúng điểm
    if (Number.isFinite(venue.lat) && Number.isFinite(venue.lng)) return `${venue.lat},${venue.lng}`;
    return [venue.name, venue.address].filter(Boolean).join(', ');
  }

  /** Bản đồ mẫu (iframe tắt / ảnh chụp tĩnh) → bản đồ Google nhúng theo địa chỉ cạnh bản đồ; bấm bản đồ mở Google Maps */
  function initializeMaps() {
    for (const map of document.querySelectorAll('[data-zl-map]')) {
      const query = mapQueries()[Number(map.dataset.zlMap)] || eventPlace();
      if (!query) continue;
      map.dataset.zlMapQuery = query;
      const src = `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=15&output=embed`;
      let frame = map.matches('iframe') ? map : map.querySelector('iframe');
      if (!frame) {
        frame = create('iframe', { title: 'Bản đồ', loading: 'lazy', referrerpolicy: 'no-referrer-when-downgrade' });
        map.replaceChildren(frame);
      }
      frame.src = src;
      frame.removeAttribute('data-external-src');
      Object.assign(frame.style, { width: '100%', height: '100%', minHeight: frame.style.minHeight || '200px', border: '0', display: 'block', pointerEvents: 'none' });
      const opener = map.matches('iframe') ? map.parentElement : map;
      opener.style.cursor = 'pointer';
      opener.addEventListener('click', (event) => {
        if (isEditing() || event.target.closest('button')) return;
        openMap('google', query);
      });
    }
  }

  /** Bản đồ gần nút nhất theo chiều dọc (nút "Chỉ đường", "Google Map"… thuộc bản đồ ngay cạnh) */
  function queryNear(element) {
    const own = element.closest('[data-zl-map]')?.dataset.zlMapQuery;
    if (own) return own;
    const top = element.getBoundingClientRect().top;
    let best = null;
    for (const map of document.querySelectorAll('[data-zl-map-query]')) {
      const distance = Math.abs(map.getBoundingClientRect().top - top);
      if (!best || distance < best.distance) best = { distance, query: map.dataset.zlMapQuery };
    }
    return best?.query || eventPlace();
  }

  function addToCalendar() {
    const event = endpoints.event;
    if (!event?.startsAt) return;
    const start = new Date(event.startsAt);
    const end = new Date(start.getTime() + 4 * 3_600_000);
    const stamp = (date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(event.title || 'Đám cưới')}&dates=${stamp(start)}/${stamp(end)}&location=${encodeURIComponent(event.place || '')}`;
    window.open(url, '_blank', 'noopener');
  }

  function initializeWidgets() {
    for (const node of document.querySelectorAll('[data-zl-hide]')) node.hidden = true;
    initializeSwipers();
    initializeGrids();
    initializeCarousels();
    initializeGalleryImages();
    initializeStorySlides();
    markGiftButtons();
    initializeGifts();
    initializeMaps();
  }

  function formObject(form) {
    const data = new FormData(form);
    const result = Object.fromEntries(data.entries());
    const eventIds = data.getAll('eventIds');
    if (eventIds.length) result.eventIds = eventIds;
    if ('guestCount' in result) result.guestCount = Number(result.guestCount);
    return result;
  }

  function normalizeFormObject(result, type) {
    const first = (...keys) => keys.map((key) => result[key]).find((value) => value !== undefined);
    const normalized = {
      name: first('name', 'fullName', 'guestName', 'guest_name', 'fullname', 'hoTen'),
      message: first('message', 'wish', 'note', 'notes', 'loiChuc'),
      website: first('website', '_website'),
    };
    if (type === 'rsvp') {
      const rawAttendance = first('attendance', 'attending', 'status', 'isGoing', 'confirm');
      normalized.attendance = ['yes', 'no', 'maybe'].includes(rawAttendance)
        ? rawAttendance
        : /^(?:yes|true|1|attending|co|có)$/i.test(String(rawAttendance)) ? 'yes'
          : /^(?:maybe|unsure|chua|chưa)$/i.test(String(rawAttendance)) ? 'maybe' : 'no';
      normalized.guestCount = Number(first('guestCount', 'guests', 'guest_count', 'numberOfGuests') ?? (normalized.attendance === 'no' ? 0 : 1));
      normalized.email = first('email', 'guestEmail');
      normalized.phone = first('phone', 'telephone', 'guestPhone', 'soDienThoai');
      normalized.side = first('side');
      normalized.eventIds = result.eventIds || result.events || [];
    }
    return Object.fromEntries(Object.entries(normalized).filter(([, value]) => value !== undefined));
  }

  function formStatus(form, state, message) {
    const output = form.querySelector('[data-wedding-form-status]');
    if (!output) return;
    output.dataset.state = state;
    output.textContent = message;
  }

  async function sendForm(form, endpoint, type) {
    if (!endpoint) {
      formStatus(form, 'error', 'Đây là bản xem trước mẫu – chưa gửi được.');
      return null;
    }
    const submitter = form.querySelector('[type="submit"]');
    submitter?.setAttribute('disabled', '');
    formStatus(form, 'loading', 'Đang gửi…');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(normalizeFormObject(formObject(form), type)),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.detail || 'Không thể gửi thông tin.');
      form.reset();
      formStatus(form, 'success', form.dataset.successMessage || 'Đã gửi thành công.');
      return result;
    } catch (error) {
      formStatus(form, 'error', error.message || 'Không thể gửi thông tin.');
      return null;
    } finally {
      submitter?.removeAttribute('disabled');
    }
  }

  function initializeRsvp() {
    if (!featureEnabled('rsvp')) return;
    const forms = [...document.querySelectorAll('form[data-wedding-rsvp], form[data-local-form]')]
      .filter((form) => form.matches('[data-wedding-rsvp]')
        || /rsvp/i.test(form.dataset.formType || form.dataset.localForm || '')
        || form.querySelector('[name="attendance"], [name="attending"], [name="guestCount"], [name="guest_count"]'));
    for (const form of forms) {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        void sendForm(form, endpoints.rsvpUrl, 'rsvp');
      });
    }
  }

  function renderWishes(container, wishes) {
    container.replaceChildren();
    for (const wish of wishes) {
      const article = document.createElement('article');
      const name = document.createElement('strong');
      const message = document.createElement('p');
      name.textContent = wish.name;
      message.textContent = wish.message;
      article.append(name, message);
      container.append(article);
    }
  }

  async function loadWishes() {
    const containers = [...document.querySelectorAll('[data-wedding-wishes]')];
    if (!containers.length || !endpoints.wishesUrl) return;
    try {
      const response = await fetch(endpoints.wishesUrl, {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return;
      const result = await response.json();
      const wishes = Array.isArray(result.wishes) ? result.wishes : [];
      if (wishes.length) containers.forEach((container) => renderWishes(container, wishes));
    } catch {
      // Public wishes are optional; the invitation remains usable when unavailable.
    }
  }

  function initializeWishes() {
    if (!featureEnabled('wishes')) return;
    const forms = [...document.querySelectorAll('form[data-wedding-wish-form], form[data-local-form]')]
      .filter((form) => form.matches('[data-wedding-wish-form]')
        || (!form.matches('[data-wedding-rsvp]')
          && !form.querySelector('[name="attendance"], [name="attending"], [name="guestCount"], [name="guest_count"]')));
    for (const form of forms) {
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const result = await sendForm(form, endpoints.wishesUrl, 'wish');
        if (result) void loadWishes();
      });
    }
    void loadWishes();
  }

  function initializeSafeExternalLinks() {
    for (const anchor of document.querySelectorAll('a[target="_blank"]')) {
      const rel = new Set((anchor.rel || '').split(/\s+/).filter(Boolean));
      rel.add('noopener');
      rel.add('noreferrer');
      anchor.rel = [...rel].join(' ');
    }
  }


  // ---------- Phần thêm của website (không có trong runtime gốc) ----------

  // Lịch tháng (scripts/zl-import.mjs đánh dấu data-zl-calendar/-day/-empty/-day-special): dựng lại theo tháng cưới.
  // Ô mẫu chụp lại một lần → gọi lại được nhiều lần (khung sửa trong admin cập nhật khi đổi ngày).
  const calendarTemplates = new WeakMap();
  function renderCalendars(data) {
    if (!data) return;
    for (const grid of document.querySelectorAll('[data-zl-calendar]')) {
      let tpl = calendarTemplates.get(grid);
      if (!tpl) {
        const cells = [...grid.children].filter((cell) => cell.matches('[data-zl-day], [data-zl-empty]'));
        const dayCells = cells.filter((cell) => cell.matches('[data-zl-day]'));
        const normal = dayCells.find((cell) => !cell.matches('[data-zl-day-special]')) || dayCells[0];
        if (!normal) continue;
        const header = [...grid.children].find((cell) => !cell.matches('[data-zl-day], [data-zl-empty]'));
        const leading = cells.slice(0, cells.indexOf(dayCells[0]));
        // Một ô đệm rộng theo % (ul > li style="width: 0%") thay cho các ô trống đầu tháng
        const spacerWidth = leading.length === 1 ? /width:\s*([\d.]+)%/.exec(leading[0].getAttribute('style') || '') : null;
        const sampleOffset = spacerWidth ? Math.round(Number(spacerWidth[1]) / (100 / 7)) : leading.length;
        // Kiểu ô theo cột (cột Chủ nhật tô màu…): ô thường đầu tiên của mỗi cột trong lịch mẫu
        const byColumn = [];
        for (const cell of dayCells) {
          const column = (sampleOffset + Number(cell.dataset.zlDay) - 1) % 7;
          if (!cell.matches('[data-zl-day-special]') && !byColumn[column]) byColumn[column] = cell.cloneNode(true);
        }
        tpl = {
          anchor: cells[0].previousElementSibling,
          normal: normal.cloneNode(true),
          byColumn,
          special: (dayCells.find((cell) => cell.matches('[data-zl-day-special]')) || normal).cloneNode(true),
          empty: cells.find((cell) => cell.matches('[data-zl-empty]'))?.cloneNode(true) || null,
          spacer: Boolean(spacerWidth),
          // Tuần bắt đầu Chủ nhật nếu ô tiêu đề đầu là CN/Sun, mặc định thứ Hai
          weekStart: header && /^(cn|sun|chủ)/i.test(header.textContent.trim()) ? 0 : 1,
        };
        calendarTemplates.set(grid, tpl);
      }
      for (const cell of [...grid.children]) if (cell.matches('[data-zl-day], [data-zl-empty]')) cell.remove();
      const fresh = [];
      const offset = (data.firstWeekday - tpl.weekStart + 7) % 7;
      if (tpl.spacer) {
        const spacer = tpl.empty.cloneNode(true);
        spacer.style.width = `${(offset * 100) / 7}%`;
        fresh.push(spacer);
      } else {
        for (let i = 0; i < offset; i++) {
          const blank = tpl.empty ? tpl.empty.cloneNode(true) : tpl.normal.cloneNode(true);
          if (!tpl.empty) {
            blank.querySelectorAll('[data-zl-day-num], [data-zl-lunar-num]').forEach((n) => { n.textContent = ''; });
            blank.style.visibility = 'hidden';
            blank.removeAttribute('data-zl-day');
            blank.setAttribute('data-zl-empty', '');
          }
          fresh.push(blank);
        }
      }
      // Ngày được đánh dấu: ngày cưới + ngày các sự kiện khác trong cùng tháng
      const marks = new Set(Array.isArray(data.marks) ? data.marks : [data.day]);
      for (let day = 1; day <= data.days; day++) {
        const cell = (marks.has(day) ? tpl.special : tpl.byColumn[(offset + day - 1) % 7] || tpl.normal).cloneNode(true);
        cell.setAttribute('data-zl-day', String(day));
        cell.toggleAttribute('data-zl-day-special', marks.has(day));
        const num = cell.matches('[data-zl-day-num]') ? cell : cell.querySelector('[data-zl-day-num]');
        if (num) num.textContent = String(day);
        const lunar = cell.querySelector('[data-zl-lunar-num]');
        if (lunar) lunar.textContent = data.lunar?.[day - 1] ?? '';
        fresh.push(cell);
      }
      if (tpl.anchor && tpl.anchor.parentElement === grid) tpl.anchor.after(...fresh);
      else grid.prepend(...fresh);
      // Năm in chìm trong lịch (scripts/zl-import.mjs đánh dấu data-zl-year)
      grid.querySelectorAll('[data-zl-year]').forEach((node) => { node.textContent = String(data.year); });
    }
  }
  window.__zlRenderCalendars = renderCalendars;

  // Mẫu FORM: khối .mc-reveal-armed ẩn (opacity 0) chờ JS ZenLove thêm .mc-reveal-visible khi cuộn tới
  function initializeFormReveal() {
    const blocks = [...document.querySelectorAll('.mc-reveal-armed:not(.mc-reveal-visible)')];
    if (!blocks.length) return;
    if (reducedMotion || !('IntersectionObserver' in window)) {
      blocks.forEach((block) => block.classList.add('mc-reveal-visible'));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('mc-reveal-visible');
        observer.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.02 });
    blocks.forEach((block) => observer.observe(block));
  }

  // Radio Ant Design trong form RSVP là ảnh chụp tĩnh: đồng bộ class "đã chọn" khi khách bấm
  function initializeChoiceWidgets() {
    for (const input of document.querySelectorAll('form input.ant-radio-input[name]')) {
      input.addEventListener('change', () => {
        for (const peer of input.form.querySelectorAll(`input.ant-radio-input[name="${CSS.escape(input.name)}"]`)) {
          peer.closest('.ant-radio')?.classList.toggle('ant-radio-checked', peer.checked);
          peer.closest('.ant-radio-wrapper')?.classList.toggle('ant-radio-wrapper-checked', peer.checked);
        }
      });
    }
  }

  function create(tag, attrs = {}, text) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value !== false && value !== undefined) element.setAttribute(key, value === true ? '' : value);
    }
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function labeled(text, control) {
    const wrapper = create('label', { class: 'zl-field' });
    wrapper.append(create('span', {}, text), control);
    return wrapper;
  }

  function options(select, entries) {
    for (const [value, text] of entries) select.append(create('option', { value }, text));
    return select;
  }

  /** Cuối form: ô chống bot ẩn (cùng quy ước "website" với thiệp thường), nút gửi, dòng trạng thái */
  function formFooter(form, label) {
    form.append(
      create('input', { name: 'website', tabindex: '-1', autocomplete: 'off', class: 'zl-trap', 'aria-hidden': 'true' }),
      create('button', { type: 'submit', class: 'zl-submit' }, label),
      create('p', { 'data-wedding-form-status': '', role: 'status', class: 'zl-form-status' }),
    );
  }

  function openDialog(title, build) {
    const dialog = create('dialog', { class: 'zl-dialog', 'aria-label': title });
    const close = create('button', { type: 'button', class: 'zl-dialog-close', 'aria-label': 'Đóng' }, '×');
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => dialog.remove());
    dialog.append(close, create('h2', {}, title));
    build(dialog);
    document.body.append(dialog);
    dialog.showModal();
  }

  function rsvpDialog() {
    openDialog('Xác nhận tham dự', (dialog) => {
      const form = create('form', { class: 'zl-dialog-form', 'data-success-message': 'Cảm ơn bạn đã xác nhận!' });
      const choice = create('fieldset', { class: 'zl-choice' });
      choice.append(create('legend', {}, 'Bạn sẽ tham dự chứ?'));
      for (const [value, text] of [['yes', 'Có, tôi sẽ tham dự'], ['no', 'Rất tiếc, tôi không thể đến']]) {
        const option = create('label');
        option.append(create('input', { type: 'radio', name: 'attendance', value, checked: value === 'yes' }), text);
        choice.append(option);
      }
      form.append(
        labeled('Họ tên *', create('input', { name: 'name', required: true, maxlength: '80', autocomplete: 'name' })),
        labeled('Số điện thoại', create('input', { name: 'phone', type: 'tel', maxlength: '20', autocomplete: 'tel' })),
        choice,
        labeled('Số người', options(create('select', { name: 'guestCount' }), Array.from({ length: 10 }, (_, i) => [String(i + 1), String(i + 1)]))),
        labeled('Bạn là khách của', options(create('select', { name: 'side' }), [['', '—'], ['groom', 'Nhà trai'], ['bride', 'Nhà gái']])),
        labeled('Lời nhắn', create('textarea', { name: 'message', rows: '3', maxlength: '300' })),
      );
      formFooter(form, 'Gửi xác nhận');
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        void sendForm(form, endpoints.rsvpUrl, 'rsvp');
      });
      dialog.append(form);
    });
  }

  async function fillWishList(list) {
    if (!endpoints.wishesUrl) {
      list.replaceChildren(create('p', { class: 'zl-muted' }, 'Bản xem trước mẫu – chưa có lời chúc.'));
      return;
    }
    try {
      const response = await fetch(endpoints.wishesUrl, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
      const result = response.ok ? await response.json() : {};
      const wishes = Array.isArray(result.wishes) ? result.wishes : [];
      list.replaceChildren(...(wishes.length
        ? wishes.map((wish) => {
          const article = create('article');
          article.append(create('strong', {}, wish.name), create('p', {}, wish.message));
          return article;
        })
        : [create('p', { class: 'zl-muted' }, 'Chưa có lời chúc nào – hãy là người đầu tiên!')]));
    } catch {
      list.replaceChildren(create('p', { class: 'zl-muted' }, 'Không tải được lời chúc.'));
    }
  }

  function wishDialog(withForm) {
    openDialog(withForm ? 'Gửi lời chúc' : 'Lời chúc', (dialog) => {
      const list = create('div', { class: 'zl-wish-list' });
      if (withForm) {
        const form = create('form', { class: 'zl-dialog-form', 'data-success-message': 'Cảm ơn lời chúc của bạn!' });
        form.append(
          labeled('Tên của bạn *', create('input', { name: 'name', required: true, maxlength: '60', autocomplete: 'name' })),
          labeled('Lời chúc *', create('textarea', { name: 'message', required: true, rows: '4', maxlength: '500' })),
        );
        formFooter(form, 'Gửi lời chúc');
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          if (await sendForm(form, endpoints.wishesUrl, 'wish')) void fillWishList(list);
        });
        dialog.append(form);
      }
      dialog.append(list);
      void fillWishList(list);
    });
  }

  function openMap(provider, near) {
    const venue = (Array.isArray(config.events) ? config.events[0] : null)?.venue || {};
    const query = near || eventPlace();
    // Truy vấn dạng "lat,lng" (địa điểm sự kiện có toạ độ) → Apple Maps dùng ll=, tên nơi tổ chức làm nhãn
    const isCoords = /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(query);
    // Bản đồ của một địa chỉ cụ thể (nhà trai/nhà gái…) tìm theo địa chỉ đó; còn lại dùng link bản đồ admin nhập
    const url = provider === 'apple'
      ? isCoords
        ? `https://maps.apple.com/?ll=${query}&q=${encodeURIComponent(venue.name || venue.address || query)}`
        : `https://maps.apple.com/?q=${encodeURIComponent(query)}`
      : !near && /^https?:\/\//i.test(venue.mapUrl || '') ? venue.mapUrl : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
    if (query || venue.mapUrl) window.open(url, '_blank', 'noopener');
  }

  // Nút do scripts/zl-import.mjs gắn data-zl-open (vốn chạy bằng JS ZenLove)
  function initializeActions() {
    const actions = {
      rsvp: rsvpDialog,
      wish: () => wishDialog(true),
      wishes: () => wishDialog(false),
      'map-google': (button) => openMap('google', queryNear(button)),
      'map-apple': (button) => openMap('apple', queryNear(button)),
      calendar: addToCalendar,
      gift: giftDialog,
    };
    for (const button of document.querySelectorAll('[data-zl-open]')) {
      const action = actions[button.dataset.zlOpen];
      if (!action) continue;
      button.addEventListener('click', (event) => {
        // Đang bật sửa trực tiếp trong admin: bấm vào chữ để sửa, không mở hộp
        if (document.documentElement.classList.contains('wedding-preview-editor')) return;
        event.preventDefault();
        action(button);
      });
    }
  }

  // Mẫu CANVAS rộng cố định (vd. 488px): màn hình hẹp hơn → thu nhỏ cả thiệp bằng zoom, kéo cao khung cho vừa màn hình.
  // editor-bridge đọc data-zl-zoom để đổi toạ độ chuột khi kéo/đổi cỡ ảnh.
  function fitFrame() {
    const card = document.querySelector('.zl-feed-card.zen-desktop-app');
    if (!card) return;
    const fit = () => {
      // Bề rộng thật của khung nhìn (không tính thanh cuộn); lấy giá trị nhỏ hơn để thiệp không bao giờ tràn ngang
      const width = Math.min(innerWidth, document.documentElement.clientWidth || innerWidth);
      card.style.zoom = '';
      const zoom = card.offsetWidth > width ? width / card.offsetWidth : 1;
      card.style.zoom = zoom === 1 ? '' : String(zoom);
      card.style.setProperty('--zl-fit-height', `${innerHeight / zoom}px`);
      document.documentElement.dataset.zlZoom = String(zoom);
    };
    fit();
    addEventListener('resize', fit, { passive: true });
    addEventListener('orientationchange', () => setTimeout(fit, 250), { passive: true });
  }

  // ---------- Khoá thiệp vừa màn hình ----------

  // Màn mở thiệp (phong bì, cửa, ảnh bìa, màn mở đầu) đang hiện → khoá cuộn tới khi mở (runtime.css: html.zl-locked)
  const scrollLocks = new Set();
  function lockScroll(reason) {
    scrollLocks.add(reason);
    document.documentElement.classList.add('zl-locked');
  }
  function unlockScroll(reason) {
    scrollLocks.delete(reason);
    if (!scrollLocks.size) document.documentElement.classList.remove('zl-locked');
  }

  // Không phóng to, không lệch ngang: Safari iOS bỏ qua user-scalable=no và touch-action với thao tác hai ngón
  // → chặn sự kiện gesture* / chạm nhiều ngón; khung cuộn chính bị kéo lệch ngang (quán tính, focus ô nhập…) thì kéo về 0
  function lockGestures() {
    for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
      document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
    }
    document.addEventListener('touchmove', (event) => {
      if (event.touches.length > 1) event.preventDefault();
    }, { passive: false });
    for (const scroller of document.querySelectorAll('[data-invitation-scroll], .zl-feed-card .scroll-view, .zl-feed-card, .zl-feed-stage')) {
      scroller.addEventListener('scroll', () => {
        if (scroller.scrollLeft) scroller.scrollLeft = 0;
      }, { passive: true });
    }
    addEventListener('scroll', () => {
      if (scrollX) scrollTo(0, scrollY);
    }, { passive: true });
  }

  function initialize() {
    fitFrame();
    lockGestures();
    renderCalendars(endpoints.calendar);
    applySections();
    installBackgroundMediaMarkers();
    applyImageEditorState();
    initializeSafeExternalLinks();
    initializeRevealAnimations();
    initializeFormReveal();
    initializeInvitationScrolling();
    const music = initializeMusic();
    const openEnvelope = initializeEnvelope(music);
    const closeOpening = initializeOpeningScreen(music);
    initializeIntro(music, () => { openEnvelope(); closeOpening(); });
    initializeStudioFooter();
    initializeCountdowns();
    initializeWidgets();
    initializeChoiceWidgets();
    initializeRsvp();
    initializeWishes();
    initializeActions();
    document.documentElement.classList.add('wedding-runtime-ready');
    document.dispatchEvent(new CustomEvent('wedding:ready', { detail: { config, templateId } }));
  }

  addEventListener('pagehide', () => timers.forEach(clearInterval), { once: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();
