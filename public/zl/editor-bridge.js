// Cầu sửa trực tiếp trên thiệp mẫu ZenLove (admin bấm vào chữ/ảnh trong iframe xem trước), giao tiếp với trang cha bằng postMessage.
// Bản chỉnh từ template/public/runtime/editor-bridge.js: đường dẫn /zl/, bỏ nút "Thêm ảnh", thêm lệnh "draft-slots",
// đổi toạ độ chuột theo zoom của thiệp CANVAS, bấm vào chữ nằm trên ảnh nền thì sửa chữ.
(() => {
  'use strict';

  const MARKER = 'wedding-preview-editor';
  const VERSION = 1;
  const PATH_PREFIX = 'extensions.x-source-slots.';
  const START_PREFIX = 'wedding-edit:start:';
  const END_PREFIX = 'wedding-edit:end:';
  const TEXT_ATTRIBUTES = ['placeholder', 'title', 'alt', 'aria-label'];
  const EXCLUDED_PARENTS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
  const DIRECT_TEXT_PARENTS = new Set(['OPTION', 'SELECT', 'TEXTAREA']);
  const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
  const SVG_TEXT_PARENTS = new Set(['text', 'textPath', 'tspan']);

  let currentScriptUrl;
  try {
    currentScriptUrl = new URL(document.currentScript?.src || '', window.location.href);
  } catch {
    return;
  }
  if (
    new URL(window.location.href).searchParams.get('editor') !== '1'
    || currentScriptUrl.origin !== window.location.origin
    || !currentScriptUrl.pathname.endsWith('/zl/editor-bridge.js')
    || window.parent === window
  ) return;

  // runtime.js thu nhỏ thiệp CANVAS bằng CSS zoom → toạ độ chuột (px màn hình) phải chia cho zoom
  const zoomFactor = () => Number(document.documentElement.dataset.zlZoom) || 1;

  let parentOrigin;
  try {
    parentOrigin = window.parent.location.origin;
  } catch {
    return;
  }
  if (parentOrigin !== window.location.origin) return;

  const parentWindow = window.parent;
  let activeEditor = null;
  // Tắt "Bấm để sửa trên thiệp" (lệnh set-interactive): vẫn nhận bản nháp từ trang admin nhưng bấm/kéo như khách
  let interactive = true;

  function emit(type, path = '', value = '', extra = {}) {
    parentWindow.postMessage({ marker: MARKER, version: VERSION, type, path, value, ...extra }, parentOrigin);
  }

  function normalizedText(value) {
    return String(value ?? '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function cleanValue(value) {
    return String(value ?? '').replace(/\r\n?/g, '\n').trim().slice(0, 5_000);
  }

  function readSlots() {
    const node = document.getElementById('wedding-template-data');
    if (!node) return {};
    try {
      const parsed = JSON.parse(node.textContent || '{}');
      const slots = parsed?.extensions?.['x-source-slots'];
      return slots && typeof slots === 'object' && !Array.isArray(slots) ? slots : {};
    } catch {
      return {};
    }
  }

  function addEditorStyles() {
    const style = document.createElement('style');
    style.id = 'wedding-preview-editor-styles';
    style.textContent = `
      @keyframes wedding-slot-flash { 0%, 55% { outline-color: #c9a96e; background-color: rgba(201, 169, 110, .28); } 100% { outline-color: transparent; background-color: transparent; } }
      .wedding-slot-flash { outline: 2px solid #c9a96e !important; outline-offset: 3px; animation: wedding-slot-flash 1.8s ease-out; }
      html.wedding-preview-editor [data-wedding-edit-path] {
        cursor: text !important;
        pointer-events: auto !important;
        outline: 1px dashed transparent;
        outline-offset: 3px;
        transition: outline-color 120ms ease, background-color 120ms ease;
      }
      html.wedding-preview-editor [data-wedding-edit-path]:hover,
      html.wedding-preview-editor [data-wedding-edit-attrs]:hover {
        outline: 1px dashed rgba(2, 132, 199, 0.9) !important;
        outline-offset: 3px;
      }
      html.wedding-preview-editor [data-wedding-edit-path][contenteditable] {
        background: rgba(224, 242, 254, 0.92) !important;
        box-shadow: 0 0 0 3px rgba(14, 165, 233, 0.3) !important;
        outline: 2px solid #0284c7 !important;
        white-space: pre-wrap;
      }
      html.wedding-preview-editor [data-wedding-edit-attrs] {
        cursor: text !important;
        pointer-events: auto !important;
      }
      .wedding-preview-attribute-editor {
        position: fixed;
        z-index: 2147483647;
        box-sizing: border-box;
        min-width: 180px;
        min-height: 38px;
        padding: 7px 10px;
        border: 2px solid #0284c7;
        border-radius: 7px;
        background: #fff;
        color: #0f172a;
        font: 14px/1.4 system-ui, sans-serif;
        box-shadow: 0 10px 30px rgba(15, 23, 42, 0.24);
      }
      html.wedding-preview-editor [data-wedding-media-instance] {
        cursor: grab !important;
        pointer-events: auto !important;
        outline: 2px dashed transparent;
        outline-offset: 3px;
      }
      html.wedding-preview-editor [data-wedding-media-instance]:hover,
      html.wedding-preview-editor [data-wedding-media-instance].wedding-image-selected {
        outline-color: #f43f5e !important;
      }
      /* Thanh công cụ ảnh: cố định cuối khung (không che ảnh, không chạy ra ngoài màn hình), nút to dễ bấm */
      .wedding-image-toolbar {
        position: fixed;
        left: 8px;
        right: 8px;
        bottom: 8px;
        z-index: 2147483647;
        padding: 10px;
        border-radius: 14px;
        background: #fff;
        box-shadow: 0 10px 34px rgba(15, 23, 42, .32);
        font: 14px/1.2 system-ui, sans-serif;
        color: #0f172a;
      }
      .wedding-image-toolbar[hidden] { display: none !important; }
      .wedding-image-toolbar p { margin: 0 0 8px; font-size: 12px; color: #64748b; }
      .wedding-image-toolbar .wedding-image-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
      .wedding-image-toolbar button {
        min-height: 42px;
        padding: 0 10px;
        border: 0;
        border-radius: 10px;
        background: #f1f5f9;
        color: #0f172a;
        font: 600 14px/1.2 system-ui, sans-serif;
        cursor: pointer;
      }
      .wedding-image-toolbar button:hover { background: #e2e8f0; }
      .wedding-image-toolbar button[data-action="album"] { background: #f43f5e; color: #fff; }
      .wedding-image-toolbar button[data-action="delete"] { color: #b91c1c; }
      .wedding-image-toolbar button[data-action="done"] { grid-column: 1 / -1; background: #0f172a; color: #fff; }
      .wedding-image-resize {
        position: fixed;
        z-index: 2147483647;
        width: 18px;
        height: 18px;
        border: 2px solid #fff;
        border-radius: 50%;
        background: #f43f5e;
        cursor: nwse-resize;
        box-shadow: 0 2px 8px rgba(15, 23, 42, .3);
      }
      .wedding-image-resize[hidden] { display: none !important; }
    `;
    document.head.append(style);
  }

  function readConfig() {
    const node = document.getElementById('wedding-template-data');
    try { return JSON.parse(node?.textContent || '{}'); } catch { return {}; }
  }

  // Giống public/zl/runtime.js: nhận ảnh nền theo biến CSS trong style ("var(--zl-media-0026, …)") – không đổi khi ảnh được
  // thay bằng ảnh album – rồi mới so URL (src ảnh album là đường dẫn tuyệt đối /api/photos/…)
  function installBackgroundMediaMarkers() {
    const media = readConfig().extensions?.['x-source-media'];
    if (!media || typeof media !== 'object') return;
    const backgrounds = Object.entries(media)
      .filter(([, entry]) => entry?.kind === 'background' && typeof entry.src === 'string')
      .map(([id, entry]) => ({ id, source: /^(?:\/|https?:)/.test(entry.src) ? entry.src : `/${entry.src.replace(/^\.\//, '')}` }));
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

  // Ảnh nền (background) gắn lên khối chứa cả chữ (vd. nền cả trang thiệp): bấm vào chữ bên trong thì sửa chữ,
  // không chọn ảnh nền – bridge gốc luôn ưu tiên ảnh nên không sửa được chữ nào trên các mẫu có nền ảnh.
  function mediaTargetFor(target) {
    const media = target.closest('[data-wedding-media-instance]');
    if (!media) return null;
    const text = target.closest('[data-wedding-edit-path], [data-wedding-edit-attrs]');
    return text && text !== media && media.contains(text) ? null : media;
  }

  function imageTarget(element) {
    return String(readConfig().extensions?.['x-source-engine']).toUpperCase() === 'CANVAS'
      ? element.closest('[data-node-id]') || element
      : element;
  }

  let selectedImage = null;
  let imageToolbar = null;
  let resizeHandle = null;
  let imageFileInput = null;

  function positionImageTools() {
    if (!selectedImage || !imageToolbar) return;
    const rect = imageTarget(selectedImage).getBoundingClientRect();
    if (resizeHandle) {
      resizeHandle.style.left = `${Math.max(0, rect.right - 9)}px`;
      resizeHandle.style.top = `${Math.max(0, rect.bottom - 9)}px`;
    }
  }

  function deselectImage() {
    selectedImage?.classList.remove('wedding-image-selected');
    selectedImage = null;
    if (imageToolbar) imageToolbar.hidden = true;
    if (resizeHandle) resizeHandle.hidden = true;
  }

  function selectImage(element, { choose = false } = {}) {
    selectedImage?.classList.remove('wedding-image-selected');
    selectedImage = element;
    selectedImage.classList.add('wedding-image-selected');
    imageToolbar.hidden = false;
    const canvas = String(readConfig().extensions?.['x-source-engine']).toUpperCase() === 'CANVAS';
    resizeHandle.hidden = !canvas;
    imageToolbar.querySelector('p').textContent = canvas
      ? 'Ảnh đã chọn · kéo ảnh để đổi vị trí, kéo chấm đỏ để đổi cỡ'
      : 'Ảnh đã chọn · kéo ảnh sang chỗ ảnh khác để đổi thứ tự';
    positionImageTools();
    emit('image-select', element.dataset.weddingMediaPath || '', '', {
      instanceId: element.dataset.weddingMediaInstance,
      mediaId: element.dataset.weddingMediaId,
    });
    if (choose) {
      imageFileInput.dataset.action = 'replace';
      imageFileInput.click();
    }
  }

  function installImageTools() {
    imageToolbar = document.createElement('div');
    imageToolbar.className = 'wedding-image-toolbar';
    imageToolbar.dataset.weddingEditorUi = 'true';
    imageToolbar.hidden = true;
    imageToolbar.innerHTML = '<p></p><div class="wedding-image-actions">'
      + '<button type="button" data-action="album">Chọn từ album</button>'
      + '<button type="button" data-action="replace">Tải ảnh mới</button>'
      + '<button type="button" data-action="reset">Dùng lại ảnh gốc</button>'
      + '<button type="button" data-action="delete">Ẩn ảnh này</button>'
      + '<button type="button" data-action="done">Xong</button></div>';
    imageFileInput = document.createElement('input');
    imageFileInput.type = 'file';
    imageFileInput.accept = 'image/png,image/jpeg,image/gif,image/webp,image/avif';
    imageFileInput.hidden = true;
    imageFileInput.dataset.weddingEditorUi = 'true';
    resizeHandle = document.createElement('button');
    resizeHandle.type = 'button';
    resizeHandle.className = 'wedding-image-resize';
    resizeHandle.setAttribute('aria-label', 'Đổi kích thước ảnh');
    resizeHandle.dataset.weddingEditorUi = 'true';
    resizeHandle.hidden = true;
    document.body.append(imageToolbar, imageFileInput, resizeHandle);

    imageToolbar.addEventListener('click', (event) => {
      const action = event.target.closest('button')?.dataset.action;
      if (!selectedImage || !action) return;
      const ids = { instanceId: selectedImage.dataset.weddingMediaInstance, mediaId: selectedImage.dataset.weddingMediaId };
      if (action === 'done') return deselectImage();
      if (action === 'album') return emit('image-pick', selectedImage.dataset.weddingMediaPath || '', '', ids);
      if (action === 'reset') return emit('image-reset', selectedImage.dataset.weddingMediaPath || '', '', ids);
      if (action === 'delete') {
        if (!confirm('Xoá ảnh này khỏi bản sửa?')) return;
        imageTarget(selectedImage).hidden = true;
        emit('image-delete', selectedImage.dataset.weddingMediaPath || '', '', {
          instanceId: selectedImage.dataset.weddingMediaInstance,
          mediaId: selectedImage.dataset.weddingMediaId,
        });
        deselectImage();
        return;
      }
      imageFileInput.dataset.action = action;
      imageFileInput.click();
    });
    imageFileInput.addEventListener('change', () => {
      const file = imageFileInput.files?.[0];
      if (!file || !selectedImage) return;
      emit('image-file', selectedImage.dataset.weddingMediaPath || '', '', {
        action: imageFileInput.dataset.action || 'replace',
        instanceId: selectedImage.dataset.weddingMediaInstance,
        mediaId: selectedImage.dataset.weddingMediaId,
        file,
      });
      imageFileInput.value = '';
    });

    let resizing = null;
    resizeHandle.addEventListener('pointerdown', (event) => {
      if (!selectedImage) return;
      const target = imageTarget(selectedImage);
      const rect = target.getBoundingClientRect();
      resizing = { target, x: event.clientX, y: event.clientY, width: rect.width / zoomFactor(), height: rect.height / zoomFactor() };
      resizeHandle.setPointerCapture(event.pointerId);
      event.preventDefault();
    });
    resizeHandle.addEventListener('pointermove', (event) => {
      if (!resizing) return;
      const ratio = resizing.width / Math.max(1, resizing.height);
      const width = Math.max(40, resizing.width + (event.clientX - resizing.x) / zoomFactor());
      resizing.target.style.width = `${width}px`;
      resizing.target.style.height = `${width / ratio}px`;
      positionImageTools();
    });
    resizeHandle.addEventListener('pointerup', (event) => {
      if (!resizing || !selectedImage) return;
      resizeHandle.releasePointerCapture(event.pointerId);
      const rect = resizing.target.getBoundingClientRect();
      emit('image-layout', '', '', {
        instanceId: selectedImage.dataset.weddingMediaInstance,
        width: Math.round(rect.width / zoomFactor()),
        height: Math.round(rect.height / zoomFactor()),
      });
      resizing = null;
    });
  }

  function installImageMarkers() {
    const isCanvas = String(readConfig().extensions?.['x-source-engine']).toUpperCase() === 'CANVAS';
    for (const element of document.querySelectorAll('[data-wedding-media-instance]')) {
      element.tabIndex = 0;
      element.setAttribute('aria-label', element.alt ? `${element.alt}. Bấm để thay ảnh` : 'Bấm để thay ảnh');
      if (!isCanvas) element.draggable = interactive;
    }

    let drag = null;
    document.addEventListener('pointerdown', (event) => {
      if (!interactive || !isCanvas || event.button !== 0 || !(event.target instanceof Element)) return;
      const element = mediaTargetFor(event.target);
      if (!element || event.target.closest('[data-wedding-editor-ui]')) return;
      selectImage(element);
      const target = imageTarget(element);
      drag = { element, target, x: event.clientX, y: event.clientY, dx: 0, dy: 0, moved: false };
      target.setPointerCapture?.(event.pointerId);
    }, true);
    document.addEventListener('pointermove', (event) => {
      if (!drag) return;
      drag.dx += (event.clientX - drag.x) / zoomFactor();
      drag.dy += (event.clientY - drag.y) / zoomFactor();
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.moved ||= Math.abs(drag.dx) + Math.abs(drag.dy) > 3;
      if (!drag.moved) return;
      const previousX = Number(drag.target.dataset.weddingImageX || 0);
      const previousY = Number(drag.target.dataset.weddingImageY || 0);
      drag.target.style.translate = `${previousX + drag.dx}px ${previousY + drag.dy}px`;
      positionImageTools();
      event.preventDefault();
    }, true);
    document.addEventListener('pointerup', (event) => {
      if (!drag) return;
      if (drag.moved) {
        const x = Number(drag.target.dataset.weddingImageX || 0) + drag.dx;
        const y = Number(drag.target.dataset.weddingImageY || 0) + drag.dy;
        drag.target.dataset.weddingImageX = String(x);
        drag.target.dataset.weddingImageY = String(y);
        emit('image-layout', '', '', { instanceId: drag.element.dataset.weddingMediaInstance, x: Math.round(x), y: Math.round(y) });
        drag.element.dataset.weddingSuppressClick = 'true';
      }
      drag.target.releasePointerCapture?.(event.pointerId);
      drag = null;
    }, true);

    let formDrag = null;
    document.addEventListener('dragstart', (event) => {
      if (!interactive || isCanvas || !(event.target instanceof Element)) return;
      formDrag = mediaTargetFor(event.target);
      if (formDrag) selectImage(formDrag);
    }, true);
    document.addEventListener('dragover', (event) => {
      if (!formDrag || !(event.target instanceof Element)) return;
      const over = mediaTargetFor(event.target);
      if (!over || over === formDrag || over.parentElement !== formDrag.parentElement) return;
      event.preventDefault();
      const rect = over.getBoundingClientRect();
      over.parentElement.insertBefore(formDrag, event.clientX < rect.left + rect.width / 2 ? over : over.nextSibling);
    }, true);
    document.addEventListener('drop', (event) => {
      if (!formDrag?.parentElement) return;
      event.preventDefault();
      const order = [...formDrag.parentElement.querySelectorAll(':scope > [data-wedding-media-instance]')]
        .map((element) => element.dataset.weddingMediaInstance);
      emit('image-reorder', '', '', { order });
      formDrag = null;
    }, true);
  }

  function decorateTextTarget(element, path) {
    element.setAttribute('data-wedding-edit-path', path);
    element.setAttribute('role', 'textbox');
    element.setAttribute('aria-label', 'Nhấp để sửa nội dung thiệp');
    element.setAttribute('tabindex', '0');
    return element;
  }

  function createTextWrapper(parent, path) {
    if (!(parent instanceof Element)) return null;
    if (
      DIRECT_TEXT_PARENTS.has(parent.tagName)
      || (parent.namespaceURI === SVG_NAMESPACE && !SVG_TEXT_PARENTS.has(parent.localName))
    ) {
      const existingPath = parent.getAttribute('data-wedding-edit-path');
      return !existingPath || existingPath === path ? decorateTextTarget(parent, path) : null;
    }
    const wrapper = parent.namespaceURI === SVG_NAMESPACE
      ? document.createElementNS(SVG_NAMESPACE, 'tspan')
      : document.createElement('span');
    return decorateTextTarget(wrapper, path);
  }

  function makeTextTarget(node, path) {
    if (!path.startsWith(PATH_PREFIX) || !node.parentNode) return null;
    const parent = node.parentNode;
    const wrapper = createTextWrapper(parent, path);
    if (!wrapper) return null;
    if (wrapper === parent) return wrapper;
    parent.insertBefore(wrapper, node);
    wrapper.append(node);
    return wrapper;
  }

  function installCommentMarkers(registeredPaths) {
    const walker = document.createTreeWalker(document, NodeFilter.SHOW_COMMENT);
    const starts = [];
    while (walker.nextNode()) {
      if (walker.currentNode.data.startsWith(START_PREFIX)) starts.push(walker.currentNode);
    }
    for (const start of starts) {
      const path = start.data.slice(START_PREFIX.length);
      if (!path.startsWith(PATH_PREFIX) || !start.parentNode) continue;
      let end = start.nextSibling;
      while (end && !(end.nodeType === Node.COMMENT_NODE && end.data === `${END_PREFIX}${path}`)) {
        end = end.nextSibling;
      }
      if (!end) continue;
      const parent = start.parentNode;
      const wrapper = createTextWrapper(parent, path);
      if (!wrapper) continue;
      if (wrapper !== parent) {
        parent.insertBefore(wrapper, start.nextSibling);
        while (wrapper.nextSibling && wrapper.nextSibling !== end) wrapper.append(wrapper.nextSibling);
      }
      start.remove();
      end.remove();
      registeredPaths.add(path);
    }
  }

  function registerDirectTextMarkers(registeredPaths) {
    for (const element of document.querySelectorAll('[data-wedding-edit-path]')) {
      const path = element.getAttribute('data-wedding-edit-path') || '';
      if (!path.startsWith(PATH_PREFIX)) continue;
      decorateTextTarget(element, path);
      registeredPaths.add(path);
    }
  }

  function parseAttributeEntries(element) {
    const raw = element.getAttribute('data-wedding-edit-attrs') || '';
    const entries = [];
    for (const token of raw.split(/\s+/)) {
      const separator = token.indexOf(':');
      if (separator < 1) continue;
      const attribute = token.slice(0, separator);
      const slotId = token.slice(separator + 1);
      if (!TEXT_ATTRIBUTES.includes(attribute) || !/^text-\d+$/.test(slotId)) continue;
      entries.push({ attribute, path: `${PATH_PREFIX}${slotId}` });
    }
    return entries;
  }

  function registerAttributeMarkers(registeredPaths) {
    for (const element of document.querySelectorAll('[data-wedding-edit-attrs]')) {
      for (const entry of parseAttributeEntries(element)) registeredPaths.add(entry.path);
    }
  }

  function addAttributeMarker(element, attribute, slotId) {
    const token = `${attribute}:${slotId}`;
    const current = element.getAttribute('data-wedding-edit-attrs') || '';
    const tokens = current.split(/\s+/).filter(Boolean);
    if (!tokens.includes(token)) tokens.push(token);
    element.setAttribute('data-wedding-edit-attrs', tokens.join(' '));
  }

  function installLegacyFallback(slots, registeredPaths) {
    const remainingByValue = new Map();
    for (const [slotId, value] of Object.entries(slots)) {
      const path = `${PATH_PREFIX}${slotId}`;
      if (registeredPaths.has(path) || typeof value !== 'string') continue;
      const key = normalizedText(value);
      if (!key) continue;
      const paths = remainingByValue.get(key) || [];
      paths.push({ path, slotId });
      remainingByValue.set(key, paths);
    }

    for (const element of document.querySelectorAll('*')) {
      if (element.closest('[data-wedding-editor-ui]')) continue;
      for (const attribute of TEXT_ATTRIBUTES) {
        const key = normalizedText(element.getAttribute(attribute));
        const paths = key && remainingByValue.get(key);
        if (!paths?.length) continue;
        const entry = paths.shift();
        addAttributeMarker(element, attribute, entry.slotId);
        registeredPaths.add(entry.path);
        if (!paths.length) remainingByValue.delete(key);
      }
    }

    const textWalker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (
          !node.parentElement
          || EXCLUDED_PARENTS.has(node.parentElement.tagName)
          || node.parentElement.closest('[data-wedding-edit-path], [data-wedding-editor-ui]')
        ) return NodeFilter.FILTER_REJECT;
        return normalizedText(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    const matches = [];
    while (textWalker.nextNode()) {
      const node = textWalker.currentNode;
      const paths = remainingByValue.get(normalizedText(node.nodeValue));
      if (!paths?.length) continue;
      matches.push({ node, entry: paths.shift() });
      if (!paths.length) remainingByValue.delete(normalizedText(node.nodeValue));
    }
    for (const { node, entry } of matches) {
      if (makeTextTarget(node, entry.path)) registeredPaths.add(entry.path);
    }
  }

  function selectContents(element) {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(element);
    selection?.removeAllRanges();
    selection?.addRange(range);
  }

  function finishTextEdit({ cancel = false } = {}) {
    if (activeEditor?.kind !== 'text') return;
    const editor = activeEditor;
    activeEditor = null;
    editor.element.removeAttribute('contenteditable');
    if (editor.originalContentEditable === null) editor.element.removeAttribute('contenteditable');
    else editor.element.setAttribute('contenteditable', editor.originalContentEditable);
    if (cancel) {
      editor.element.textContent = editor.originalValue;
    } else {
      const value = cleanValue(editor.element.innerText || editor.element.textContent);
      editor.element.textContent = value;
      if (value !== editor.originalValue) emit('change', editor.path, value);
    }
  }

  function beginTextEdit(element) {
    const path = element.getAttribute('data-wedding-edit-path');
    if (!path?.startsWith(PATH_PREFIX)) return;
    if (DIRECT_TEXT_PARENTS.has(element.tagName) || element.namespaceURI === SVG_NAMESPACE) {
      const originalValue = cleanValue(
        element instanceof HTMLTextAreaElement ? element.value : element.textContent,
      );
      beginOverlayEdit(element, {
        path,
        originalValue,
        label: 'Sửa nội dung thiệp',
        apply(value) {
          if (element instanceof HTMLTextAreaElement) element.value = value;
          element.textContent = value;
        },
      });
      return;
    }
    if (activeEditor) {
      if (activeEditor.kind === 'text' && activeEditor.element === element) return;
      if (activeEditor.kind === 'text') finishTextEdit();
      else activeEditor.finish(false);
    }
    const originalValue = cleanValue(element.innerText || element.textContent);
    activeEditor = {
      kind: 'text',
      element,
      path,
      originalValue,
      originalContentEditable: element.getAttribute('contenteditable'),
    };
    element.setAttribute('contenteditable', 'plaintext-only');
    element.focus({ preventScroll: true });
    selectContents(element);
    emit('select', path, originalValue);
  }

  function beginOverlayEdit(element, { path, originalValue, label, apply }) {
    if (activeEditor?.kind === 'text') finishTextEdit();
    else if (activeEditor) activeEditor.finish(false);

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'wedding-preview-attribute-editor';
    input.setAttribute('data-wedding-editor-ui', 'true');
    input.setAttribute('aria-label', label);
    input.value = originalValue;
    const rect = element.getBoundingClientRect();
    input.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - 196))}px`;
    input.style.top = `${Math.max(8, Math.min(rect.top, window.innerHeight - 46))}px`;
    input.style.width = `${Math.max(180, Math.min(rect.width || 240, window.innerWidth - 16))}px`;
    document.body.append(input);

    let finished = false;
    const finish = (cancel) => {
      if (finished) return;
      finished = true;
      const value = cancel ? originalValue : cleanValue(input.value);
      input.remove();
      if (activeEditor?.input === input) activeEditor = null;
      if (!cancel) {
        apply(value);
        if (value !== originalValue) emit('change', path, value);
      }
    };
    activeEditor = { kind: 'attribute', input, path, originalValue, finish };
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        finish(true);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        finish(false);
      }
    });
    input.addEventListener('blur', () => finish(false), { once: true });
    input.focus({ preventScroll: true });
    input.select();
    emit('select', path, originalValue);
  }

  function beginAttributeEdit(element, entries, cycle = false) {
    if (!entries.length) return;
    const previousIndex = Number(element.dataset.weddingEditAttributeIndex || -1);
    const index = cycle ? (previousIndex + 1) % entries.length : 0;
    element.dataset.weddingEditAttributeIndex = String(index);
    const { attribute, path } = entries[index];
    const originalValue = cleanValue(element.getAttribute(attribute));
    beginOverlayEdit(element, {
      path,
      originalValue,
      label: `Sửa ${attribute}`,
      apply(value) {
        element.setAttribute(attribute, value);
      },
    });
  }

  function installInteractionHandlers() {
    document.addEventListener('click', (event) => {
      if (!interactive || !(event.target instanceof Element) || event.target.closest('[data-wedding-editor-ui]')) return;
      // pointerdown (CANVAS) đã chọn ảnh và setPointerCapture lên khối bọc ảnh → click trỏ vào khối bọc; dùng ảnh đã chọn
      const captured = selectedImage && imageTarget(selectedImage);
      const mediaTarget = captured && (event.target === captured || captured.contains(event.target))
        ? selectedImage
        : mediaTargetFor(event.target);
      if (mediaTarget) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (mediaTarget.dataset.weddingSuppressClick === 'true') {
          delete mediaTarget.dataset.weddingSuppressClick;
          return;
        }
        selectImage(mediaTarget);
        return;
      }
      deselectImage();
      const textTarget = event.target.closest('[data-wedding-edit-path]');
      if (textTarget) {
        if (activeEditor?.kind === 'text' && activeEditor.element === textTarget) {
          if (textTarget.closest('a, button, label, summary, [role="button"]')) event.preventDefault();
          event.stopImmediatePropagation();
          return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        beginTextEdit(textTarget);
        return;
      }
      const attributeTarget = event.target.closest('[data-wedding-edit-attrs]');
      if (!attributeTarget) return;
      const entries = parseAttributeEntries(attributeTarget);
      if (!entries.length) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      beginAttributeEdit(attributeTarget, entries, event.shiftKey);
    }, true);

    document.addEventListener('keydown', (event) => {
      if (!interactive) return;
      if (!activeEditor && (event.key === 'Enter' || event.key === ' ')) {
        if (!(event.target instanceof Element)) return;
        const mediaTarget = mediaTargetFor(event.target);
        if (mediaTarget) {
          event.preventDefault();
          event.stopImmediatePropagation();
          selectImage(mediaTarget);
          return;
        }
        const textTarget = event.target.closest('[data-wedding-edit-path]');
        if (textTarget) {
          event.preventDefault();
          event.stopImmediatePropagation();
          beginTextEdit(textTarget);
          return;
        }
        const attributeTarget = event.target.closest('[data-wedding-edit-attrs]');
        const entries = attributeTarget ? parseAttributeEntries(attributeTarget) : [];
        if (attributeTarget && entries.length) {
          event.preventDefault();
          event.stopImmediatePropagation();
          beginAttributeEdit(attributeTarget, entries, event.shiftKey);
          return;
        }
      }
      if (event.key === 'Escape' && selectedImage && !activeEditor) {
        deselectImage();
        return;
      }
      if (activeEditor?.kind !== 'text') return;
      if (event.key === 'Escape') {
        event.preventDefault();
        finishTextEdit({ cancel: true });
      } else if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        finishTextEdit();
      }
    }, true);

    document.addEventListener('focusout', (event) => {
      if (activeEditor?.kind === 'text' && event.target === activeEditor.element) finishTextEdit();
    }, true);
  }

  function setInteractive(value) {
    if (interactive === value) return;
    interactive = value;
    if (!value) {
      if (activeEditor?.kind === 'text') finishTextEdit();
      else activeEditor?.finish(false);
      selectedImage?.classList.remove('wedding-image-selected');
      selectedImage = null;
      if (imageToolbar) imageToolbar.hidden = true;
      if (resizeHandle) resizeHandle.hidden = true;
    }
    // runtime.js không mở hộp RSVP/lời chúc khi html có class này (đang sửa) → bỏ class để thử như khách
    document.documentElement.classList.toggle('wedding-preview-editor', value);
    const isCanvas = String(readConfig().extensions?.['x-source-engine']).toUpperCase() === 'CANVAS';
    if (!isCanvas) for (const element of document.querySelectorAll('[data-wedding-media-instance]')) element.draggable = value;
  }

  function init() {
    const slots = readSlots();
    const registeredPaths = new Set();
    document.documentElement.classList.toggle('wedding-preview-editor', interactive);
    addEditorStyles();
    installBackgroundMediaMarkers();
    installImageTools();
    installImageMarkers();
    installCommentMarkers(registeredPaths);
    registerDirectTextMarkers(registeredPaths);
    registerAttributeMarkers(registeredPaths);
    installLegacyFallback(slots, registeredPaths);
    installInteractionHandlers();
    emit('ready', '', '');
  }

  window.addEventListener('message', (event) => {
    if (event.origin !== parentOrigin || event.source !== parentWindow) return;
    const message = event.data;
    if (!message || message.marker !== MARKER || message.version !== VERSION) return;
    if (message.type === 'ping') emit('ready', '', '');
    if (message.type === 'cancel-active') {
      if (activeEditor?.kind === 'text') finishTextEdit({ cancel: true });
      else activeEditor?.finish(true);
    }
    // Trang admin bấm một ô trong danh sách chữ → cuộn thiệp tới chữ đó và nháy sáng
    if (message.type === 'focus-slot' && typeof message.slot === 'string' && /^text-\d+$/.test(message.slot)) {
      const path = `${PATH_PREFIX}${message.slot}`;
      const target = [...document.querySelectorAll(`[data-wedding-edit-path="${CSS.escape(path)}"]`)]
        .concat([...document.querySelectorAll('[data-wedding-edit-attrs]')].filter((element) => parseAttributeEntries(element).some((entry) => entry.path === path)))
        .find((element) => element.getClientRects().length);
      if (target) {
        target.scrollIntoView({ block: 'center', behavior: 'smooth' });
        target.classList.remove('wedding-slot-flash');
        void target.offsetWidth;
        target.classList.add('wedding-slot-flash');
        setTimeout(() => target.classList.remove('wedding-slot-flash'), 1800);
      }
      emit('focus-result', path, '', { found: Boolean(target) });
    }
    // Bật/tắt sửa trên thiệp mà không tải lại (giữ bản nháp đang hiện): tắt thì nút, nhạc, form chạy như khách
    if (message.type === 'set-interactive') setInteractive(message.value !== false);
    // Trang admin đổi ngày giờ sự kiện → đếm ngược theo ngày mới (public/zl/runtime.js)
    if (message.type === 'draft-events' && Array.isArray(message.events)) window.__zlSetEvents?.(message.events);
    // Admin sửa màn chào → hiện lại màn chào theo nội dung đang sửa (public/zl/runtime.js initializeIntro)
    if (message.type === 'draft-intro' && message.intro && typeof message.intro === 'object') window.__zlShowIntro?.(message.intro);
    // Trang admin đổi ngày sự kiện → dựng lại lịch tháng (public/zl/runtime.js)
    if (message.type === 'draft-calendar' && message.calendar && typeof message.calendar === 'object') {
      window.__zlRenderCalendars?.(message.calendar);
    }
    // Trang admin sửa chữ ở danh sách bên cạnh → cập nhật ngay trên thiệp
    if (message.type === 'draft-slots' && message.slots && typeof message.slots === 'object') {
      for (const [slotId, value] of Object.entries(message.slots)) {
        if (!/^text-\d+$/.test(slotId) || typeof value !== 'string') continue;
        const path = `${PATH_PREFIX}${slotId}`;
        for (const element of document.querySelectorAll(`[data-wedding-edit-path="${CSS.escape(path)}"]`)) {
          if (activeEditor?.element !== element) element.textContent = value;
        }
        for (const element of document.querySelectorAll('[data-wedding-edit-attrs]')) {
          for (const entry of parseAttributeEntries(element)) {
            if (entry.path === path) element.setAttribute(entry.attribute, value);
          }
        }
      }
    }
    if (message.type === 'draft-config' && message.config && typeof message.config === 'object') {
      const media = message.config.extensions?.['x-source-media'] || {};
      const items = message.config.extensions?.['x-image-editor']?.items || {};
      const isCanvas = String(message.config.extensions?.['x-source-engine']).toUpperCase() === 'CANVAS';
      const assetUrl = (source) => {
        if (source.startsWith('/')) return source;
        const relative = source.startsWith('assets/') ? source.slice(7) : source;
        return `/zl/${encodeURIComponent(message.config.templateId)}/assets/${relative.split('/').map(encodeURIComponent).join('/')}`;
      };
      for (const [mediaId, entry] of Object.entries(media)) {
        if (entry?.kind === 'background' && entry.src) {
          document.documentElement.style.setProperty(`--zl-${mediaId}`, `url("${assetUrl(entry.src).replaceAll('"', '%22')}")`);
        }
      }
      for (const [instanceId, item] of Object.entries(items)) {
        if (!item || typeof item !== 'object' || item.added !== true) continue;
        if (document.querySelector(`[data-wedding-media-instance="${CSS.escape(instanceId)}"]`)) continue;
        const source = media[item.mediaId]?.src;
        if (!source) continue;
        const element = document.createElement('img');
        element.src = assetUrl(source);
        element.alt = media[item.mediaId]?.alt || '';
        element.dataset.weddingMediaId = item.mediaId;
        element.dataset.weddingMediaInstance = instanceId;
        element.dataset.weddingMediaPath = `extensions.x-source-media.${item.mediaId}.src`;
        element.className = 'wedding-runtime-added-image';
        element.tabIndex = 0;
        element.setAttribute('aria-label', element.alt ? `${element.alt}. Bấm để thay ảnh` : 'Bấm để thay ảnh');
        element.draggable = !isCanvas;
        const reference = item.afterInstanceId
          ? document.querySelector(`[data-wedding-media-instance="${CSS.escape(item.afterInstanceId)}"]`)
          : null;
        if (isCanvas) {
          element.style.position = 'absolute';
          element.style.zIndex = String(item.zIndex || 1000);
          (document.querySelector('[data-invitation-scroll] > *')
            || document.querySelector('[data-invitation-scroll]')
            || document.body).append(element);
        } else if (reference?.parentElement) {
          reference.parentElement.insertBefore(element, reference.nextSibling);
        } else {
          (document.querySelector('main') || document.body).append(element);
        }
      }
      for (const element of document.querySelectorAll('img[data-wedding-media-id]')) {
        const source = media[element.dataset.weddingMediaId]?.src;
        if (!source) continue;
        element.src = assetUrl(source);
      }
      for (const [instanceId, item] of Object.entries(items)) {
        if (!item || typeof item !== 'object') continue;
        const element = document.querySelector(`[data-wedding-media-instance="${CSS.escape(instanceId)}"]`);
        if (!element) continue;
        const target = imageTarget(element);
        target.hidden = item.hidden === true;
        if (Number.isFinite(item.x) || Number.isFinite(item.y)) {
          target.style.translate = `${Number(item.x) || 0}px ${Number(item.y) || 0}px`;
          target.dataset.weddingImageX = String(Number(item.x) || 0);
          target.dataset.weddingImageY = String(Number(item.y) || 0);
        }
        if (Number.isFinite(item.width)) target.style.width = `${item.width}px`;
        if (Number.isFinite(item.height)) target.style.height = `${item.height}px`;
        if (Number.isFinite(item.order)) target.dataset.weddingImageOrder = String(item.order);
      }
      // Thứ tự ảnh đã kéo đổi chỗ (mẫu FORM) – như runtime.js applyImageEditorState
      const parents = new Set([...document.querySelectorAll('[data-wedding-image-order]')].map((element) => element.parentElement).filter(Boolean));
      for (const parent of parents) {
        [...parent.children]
          .filter((child) => child.hasAttribute('data-wedding-image-order'))
          .sort((left, right) => Number(left.dataset.weddingImageOrder) - Number(right.dataset.weddingImageOrder))
          .forEach((child) => parent.append(child));
      }
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
