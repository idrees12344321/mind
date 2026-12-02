/* Main reader application. Book text and image paths are stored in ../data/book.json. */
(async function initBook() {
    const [bookResponse, motivationResponse] = await Promise.all([
      fetch('data/book.json'),
      fetch('data/motivations.json')
    ]);
    if (!bookResponse.ok || !motivationResponse.ok) throw new Error('Could not load the book data files.');
    const bookData = await bookResponse.json();
    const motivationData = await motivationResponse.json();
    const chapters = bookData.groups.flatMap(group => group.chapters.map(ch => ({...ch, group:group.title})));
    let currentIndex = 0;
    const toc = document.getElementById('toc');
    const article = document.getElementById('articleBody');
    // Text-only accessibility scaling: enlarge text throughout the reader without zooming images or controls' layout.
    const textSizeStorageKey = 'mind-watches-itself-text-size';
    const baseTypography = new WeakMap();
    let textScale = 1;
    try {
      const savedScale = Number(localStorage.getItem(textSizeStorageKey));
      if (Number.isFinite(savedScale) && savedScale >= .8 && savedScale <= 2) textScale = savedScale;
    } catch (_) { /* Storage may be unavailable; controls still work for this visit. */ }
    function applyTextScale() {
      document.querySelectorAll('body *:not(.topbar):not(.topbar *)').forEach(element => {
        if (!baseTypography.has(element)) {
          const computed = getComputedStyle(element);
          baseTypography.set(element, { fontSize: computed.fontSize, lineHeight: computed.lineHeight });
        }
        const base = baseTypography.get(element);
        const fontSize = parseFloat(base.fontSize);
        if (Number.isFinite(fontSize)) element.style.fontSize = `${fontSize * textScale}px`;
        if (base.lineHeight !== 'normal') {
          const lineHeight = parseFloat(base.lineHeight);
          if (Number.isFinite(lineHeight)) element.style.lineHeight = `${lineHeight * textScale}px`;
        }
      });
      document.getElementById('textSizeValue').textContent = `${Math.round(textScale * 100)}%`;
      document.getElementById('textDecrease').disabled = textScale <= .8;
      document.getElementById('textIncrease').disabled = textScale >= 2;
      try { localStorage.setItem(textSizeStorageKey, String(textScale)); } catch (_) { /* Optional persistence. */ }
    }
    function changeTextScale(amount) {
      textScale = Math.max(.8, Math.min(2, Math.round((textScale + amount) * 100) / 100));
      applyTextScale();
    }
    const imageModal = document.getElementById('imageModal');
    const modalImage = document.getElementById('modalImage');
    let modalImages = [];
    let modalIndex = 0;
    let zoomLevel = 1;
    let panX = 0, panY = 0;
    let dragPointerId = null, dragStartX = 0, dragStartY = 0, dragOriginX = 0, dragOriginY = 0;
    let modalReturnFocus = null;
    let pageScrollY = 0;
    let previousBodyStyles = {};
    const modalStage = document.querySelector('.modal-stage');
    function clampPan() {
      const stageW = modalStage.clientWidth, stageH = modalStage.clientHeight;
      const baseW = modalImage.offsetWidth, baseH = modalImage.offsetHeight;
      const maxX = Math.max(0, (baseW * zoomLevel - stageW) / 2);
      const maxY = Math.max(0, (baseH * zoomLevel - stageH) / 2);
      panX = Math.max(-maxX, Math.min(maxX, panX));
      panY = Math.max(-maxY, Math.min(maxY, panY));
    }
    function updateModalImage() {
      const item = modalImages[modalIndex];
      if (!item) return;
      modalImage.src = item.src;
      modalImage.alt = item.alt || '';
      clampPan();
      modalImage.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomLevel})`;
      modalImage.classList.toggle('zoomed', zoomLevel > 1);
      modalImage.classList.remove('dragging');
      document.getElementById('modalCaption').textContent = item.caption || '';
      document.getElementById('modalCounter').textContent = `${modalIndex + 1} / ${modalImages.length}`;
      document.getElementById('modalPrev').disabled = modalIndex === 0;
      document.getElementById('modalNext').disabled = modalIndex === modalImages.length - 1;
      document.getElementById('modalPrev').style.opacity = modalIndex === 0 ? '.4' : '1';
      document.getElementById('modalNext').style.opacity = modalIndex === modalImages.length - 1 ? '.4' : '1';
    }
    function openImageViewer(images, index) {
      modalImages = images;
      modalIndex = index;
      zoomLevel = 1;
      panX = panY = 0;
      modalReturnFocus = document.activeElement;

      // Freeze the document behind the image viewer.
      pageScrollY = window.scrollY;
      previousBodyStyles = {
        position: document.body.style.position,
        top: document.body.style.top,
        left: document.body.style.left,
        width: document.body.style.width,
        overflow: document.body.style.overflow
      };

      updateModalImage();
      document.documentElement.classList.add('modal-open');
      document.body.style.position = 'fixed';
      document.body.style.top = `-${pageScrollY}px`;
      document.body.style.left = '0';
      document.body.style.width = '100%';
      document.body.style.overflow = 'hidden';
      imageModal.classList.add('open');
      document.getElementById('modalClose').focus();
    }
    function closeImageViewer() {
      imageModal.classList.remove('open');
      document.documentElement.classList.remove('modal-open');

      // Restore the original body styles and the exact page position.
      document.body.style.position = previousBodyStyles.position || '';
      document.body.style.top = previousBodyStyles.top || '';
      document.body.style.left = previousBodyStyles.left || '';
      document.body.style.width = previousBodyStyles.width || '';
      document.body.style.overflow = previousBodyStyles.overflow || '';
      window.scrollTo(0, pageScrollY);

      modalImage.removeAttribute('src');
      if (modalReturnFocus && modalReturnFocus.focus) modalReturnFocus.focus();
    }
    function stepModal(direction) {
      const next = modalIndex + direction;
      if (next < 0 || next >= modalImages.length) return;
      modalIndex = next;
      zoomLevel = 1;
      panX = panY = 0;
      updateModalImage();
    }
    document.getElementById('modalPrev').addEventListener('click', () => stepModal(-1));
    document.getElementById('modalNext').addEventListener('click', () => stepModal(1));
    document.getElementById('modalClose').addEventListener('click', closeImageViewer);
    document.getElementById('zoomIn').addEventListener('click', () => { zoomLevel = Math.min(zoomLevel + .25, 3); updateModalImage(); });
    document.getElementById('zoomOut').addEventListener('click', () => { zoomLevel = Math.max(zoomLevel - .25, .5); if (zoomLevel <= 1) panX = panY = 0; updateModalImage(); });
    document.getElementById('zoomReset').addEventListener('click', () => { zoomLevel = 1; panX = panY = 0; updateModalImage(); });
    modalStage.addEventListener('pointerdown', event => {
      if (zoomLevel <= 1 || event.button !== 0) return;
      dragPointerId = event.pointerId; dragStartX = event.clientX; dragStartY = event.clientY;
      dragOriginX = panX; dragOriginY = panY;
      modalStage.setPointerCapture(event.pointerId);
      modalImage.classList.add('dragging');
      event.preventDefault();
    });
    modalStage.addEventListener('pointermove', event => {
      if (dragPointerId !== event.pointerId) return;
      panX = dragOriginX + event.clientX - dragStartX;
      panY = dragOriginY + event.clientY - dragStartY;
      clampPan();
      modalImage.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomLevel})`;
    });
    function stopImageDrag(event) {
      if (dragPointerId !== event.pointerId) return;
      dragPointerId = null;
      modalImage.classList.remove('dragging');
    }
    modalStage.addEventListener('pointerup', stopImageDrag);
    modalStage.addEventListener('pointercancel', stopImageDrag);
    // Intentionally no backdrop-click handler: clicking outside the image panel never closes the modal.


    function renderToc() {
      toc.innerHTML = bookData.groups.map(group => `
        <section class="toc-group"><h3>${escapeHtml(group.title)}</h3>
          ${group.chapters.map(ch => {
            const index = chapters.findIndex(item => item.id === ch.id);
            return `<a class="nav-link" href="chapters/${encodeURIComponent(ch.id)}/index.html" data-index="${index}"><span class="num">${String(index+1).padStart(2,'0')}</span><span>${escapeHtml(ch.label)}</span></a>`;
          }).join('')}
        </section>`).join('');
      toc.querySelectorAll('[data-index]').forEach(link => link.addEventListener('click', event => { event.preventDefault(); showChapter(Number(link.dataset.index), true); }));
    }
    function escapeHtml(value) {
      return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
    }
    function renderBlocks(blocks) {
      return blocks.map(block => {
        if (block.type === 'p') return `<p>${escapeHtml(block.text)}</p>`;
        if (block.type === 'h2') return `<h2>${escapeHtml(block.text)}</h2>`;
        if (block.type === 'h3') return `<h3>${escapeHtml(block.text)}</h3>`;
        if (block.type === 'ul') return `<ul>${block.items.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
        if (block.type === 'ol') return `<ol>${block.items.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ol>`;
        if (block.type === 'callout') return `<div class="callout"><span class="callout-label">${escapeHtml(block.label || 'Note')}</span><p>${escapeHtml(block.text)}</p></div>`;
        if (block.type === 'exercise') return `<div class="exercise"><h3>${escapeHtml(block.title)}</h3><p>${escapeHtml(block.text)}</p></div>`;
        return '';
      }).join('');
    }
    function showChapter(index, addHistory = false, scrollToChapter = true) {
      currentIndex = Math.max(0, Math.min(index, chapters.length - 1));
      const chapter = chapters[currentIndex];
      document.getElementById('chapterKicker').textContent = chapter.group;
      document.getElementById('chapterTitle').textContent = chapter.title;
      document.getElementById('chapterLead').textContent = chapter.lead || '';
      document.getElementById('chapterCount').textContent = `Section ${currentIndex+1} of ${chapters.length}`;
      const lightboxImages = [
        { src: chapter.image, alt: chapter.imageAlt || `Illustrative image for ${chapter.title}`, caption: chapter.imageCaption || '' },
        ...(chapter.gallery || [])
      ];
      article.innerHTML = `
        <figure class="chapter-image">
          <button class="image-trigger" type="button" data-lightbox="0" aria-label="Open chapter image">
            <img src="${chapter.image}" alt="${escapeHtml(chapter.imageAlt || chapter.title)}" loading="lazy" decoding="async">
          </button>
          <figcaption>Select the image to enlarge</figcaption>
        </figure>
        ${(chapter.gallery || []).length ? `
          <section class="gallery-section" aria-label="Chapter image gallery">
            <div class="gallery-heading"><h2>Image gallery</h2><span>${chapter.gallery.length} additional images</span></div>
            <div class="gallery-grid">${chapter.gallery.map((image, i) => `
              <figure><button class="image-trigger" type="button" data-lightbox="${i+1}" aria-label="Open gallery image ${i+1}">
                <img src="${image.src}" alt="${escapeHtml(image.alt)}" loading="lazy" decoding="async">
              </button><figcaption>${escapeHtml(image.caption)}</figcaption></figure>`).join('')}
            </div>
          </section>` : ''}
        ${renderBlocks(chapter.content || [])}`;
      article.querySelectorAll('[data-lightbox]').forEach(button => button.addEventListener('click', () => openImageViewer(lightboxImages, Number(button.dataset.lightbox))));
      document.querySelectorAll('.nav-link').forEach(button => button.classList.toggle('active', Number(button.dataset.index) === currentIndex));
      const previous = chapters[currentIndex-1];
      const next = chapters[currentIndex+1];
      document.getElementById('chapterFooter').innerHTML = `
        ${previous ? `<a class="chapter-nav" href="chapters/${encodeURIComponent(previous.id)}/index.html" data-go="${currentIndex-1}"><small>← Previous</small><strong>${escapeHtml(previous.title)}</strong></a>` : '<span></span>'}
        ${next ? `<a class="chapter-nav next" href="chapters/${encodeURIComponent(next.id)}/index.html" data-go="${currentIndex+1}"><small>Next →</small><strong>${escapeHtml(next.title)}</strong></a>` : '<span></span>'}`;
      document.querySelectorAll('[data-go]').forEach(link => link.addEventListener('click', event => { event.preventDefault(); showChapter(Number(link.dataset.go), true); }));
      if (scrollToChapter) document.getElementById('mainContent').scrollIntoView({behavior:'smooth', block:'start'});
      document.body.classList.remove('menu-open');
      if (addHistory) history.pushState({chapterId: chapter.id}, '', `#${chapter.id}`);
      else history.replaceState({chapterId: chapter.id}, '', `#${chapter.id}`);
      document.title = `${chapter.title} | ${bookData.title}`;
      const description = chapter.seoDescription || chapter.lead || bookData.subtitle || bookData.title;
      const descriptionTag = document.querySelector('meta[name="description"]');
      if (descriptionTag) descriptionTag.content = description;
      const canonicalTag = document.querySelector('link[rel="canonical"]');
      if (canonicalTag) canonicalTag.href = `${location.origin}${location.pathname.replace(/index\.html$/, '')}chapters/${encodeURIComponent(chapter.id)}/`;
      const ogTitle = document.querySelector('meta[property="og:title"]');
      const ogDescription = document.querySelector('meta[property="og:description"]');
      if (ogTitle) ogTitle.content = document.title;
      if (ogDescription) ogDescription.content = description;
      updateProgress();
      applyTextScale();
    }
    function updateProgress() {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      document.getElementById('progressFill').style.width = `${max > 0 ? (doc.scrollTop/max)*100 : 0}%`;
    }
    const motivationMessages = motivationData.messages;
    let motivationIndex = 0;
    const motivationText = document.getElementById('motivationText');
    function rotateMotivation() {
      motivationIndex = (motivationIndex + 1) % motivationMessages.length;
      motivationText.classList.remove('is-changing');
      // Restart the small transition without delaying or hiding the message from crawlers.
      void motivationText.offsetWidth;
      motivationText.textContent = motivationMessages[motivationIndex];
      motivationText.classList.add('is-changing');
    }
    window.setInterval(rotateMotivation, (Number(motivationData.rotationSeconds) || 60) * 1000);

    renderToc();
    const initialId = location.hash.slice(1);
    const initialIndex = chapters.findIndex(ch => ch.id === initialId);
    showChapter(initialIndex >= 0 ? initialIndex : 0);
    window.addEventListener('popstate', () => { const id = location.hash.slice(1); const idx = chapters.findIndex(ch => ch.id === id); if (idx >= 0) showChapter(idx, false, false); });
    window.addEventListener('scroll', updateProgress, {passive:true});
    document.getElementById('menuToggle').addEventListener('click', () => document.body.classList.toggle('menu-open'));
    document.getElementById('contentsTop').addEventListener('click', () => { document.body.classList.add('menu-open'); document.getElementById('sidebar').scrollTop=0; });
    document.getElementById('textDecrease').addEventListener('click', () => changeTextScale(-.1));
    document.getElementById('textIncrease').addEventListener('click', () => changeTextScale(.1));
    document.getElementById('textReset').addEventListener('click', () => { textScale = 1; applyTextScale(); });
    document.getElementById('themeToggle').textContent =
      document.documentElement.dataset.theme === 'dark' ? '☀' : '◐';
    document.getElementById('themeToggle').addEventListener('click', () => {
      const dark = document.documentElement.dataset.theme !== 'dark';
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.getElementById('themeToggle').textContent = dark ? '☀' : '◐';
    });
    document.addEventListener('keydown', event => {
      if (imageModal.classList.contains('open')) {
        if (event.key === 'Escape') { event.preventDefault(); closeImageViewer(); }
        if (event.key === 'ArrowRight') { event.preventDefault(); stepModal(1); }
        if (event.key === 'ArrowLeft') { event.preventDefault(); stepModal(-1); }
        return;
      }
      if (event.key === 'ArrowRight' && !['INPUT','TEXTAREA'].includes(document.activeElement.tagName)) showChapter(currentIndex+1);
      if (event.key === 'ArrowLeft' && !['INPUT','TEXTAREA'].includes(document.activeElement.tagName)) showChapter(currentIndex-1);
      if (event.key === 'Escape') document.body.classList.remove('menu-open');
    });
  
})().catch(error => {
  console.error(error);
  const target = document.getElementById('articleBody');
  if (target) target.innerHTML = '<p class="load-error">The book could not load. Please run this project through a local web server and check the data folder.</p>';;
});
