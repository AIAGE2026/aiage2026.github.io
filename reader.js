// Only the PDF attached to this public entry can be previewed.
const reader = document.querySelector('.reader[data-pdf]');
async function preview() {
  const url = new URL(reader.dataset.pdf);
  const engine = new URL(reader.dataset.engine + '/', document.baseURI);
  if (url.origin !== 'https://aiage.pro' || engine.origin !== location.origin) return;
  const en = document.documentElement.lang === 'en';
  const sheet = reader.querySelector('.paper-sheet');
  const fallback = reader.querySelector('.reader-fallback');
  const controls = reader.querySelector('.reader-controls');
  const prev = reader.querySelector('.prev-page');
  const next = reader.querySelector('.next-page');
  const count = reader.querySelector('.page-count');
  const language = document.querySelector('nav .language');
  const original = fallback.innerHTML;
  const restore = () => {
    reader.querySelector('canvas').hidden = true;
    fallback.innerHTML = original;
    fallback.hidden = false;
    controls.hidden = true;
    sheet.removeAttribute('aria-busy');
  };
  try {
    fallback.textContent = en ? 'Loading preview…' : '正在加载预览…';
    const pdfjs = await import(new URL('pdf.min.js',engine).href);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.js',engine).href;
    const pdf = await pdfjs.getDocument({
      url:url.pathname + url.search, isEvalSupported:false, enableXfa:false,
      useSystemFonts:true, useWasm:false, disableAutoFetch:true, disableStream:true
    }).promise;
    const total = pdf.numPages;
    let page = 0;
    let rendering = false;
    async function go(n) {
      if (rendering || n < 1 || n > total || n === page) return;
      rendering = true;
      prev.disabled = next.disabled = true;
      sheet.setAttribute('aria-busy','true');
      try {
        const pdfPage = await pdf.getPage(n);
        const base = pdfPage.getViewport({scale:1});
        const scale = Math.min(1250 / base.width, 1750 / base.height);
        const viewport = pdfPage.getViewport({scale});
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        canvas.setAttribute('aria-hidden','true');
        await pdfPage.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
        pdfPage.cleanup();
        reader.querySelector('canvas').replaceWith(canvas);
        fallback.hidden = true;
        sheet.style.aspectRatio = canvas.width + ' / ' + canvas.height;
        page = n;
        prev.disabled = page === 1;
        next.disabled = page === total;
        controls.hidden = false;
        count.textContent = page + ' / ' + total;
        const fragment = '#page=' + page;
        language.hash = page === 1 ? '' : fragment;
        for (const link of reader.querySelectorAll('a')) link.hash = fragment;
        if (location.hash !== '#top' || page > 1) {
          history.replaceState(null,'',location.pathname + location.search + language.hash);
        }
      } catch {
        restore();
      } finally {
        sheet.removeAttribute('aria-busy');
        rendering = false;
      }
    }
    const requested = () => {
      const number = Number(/^#page=(\d+)$/.exec(location.hash)?.[1]);
      return number >= 1 && number <= total ? number : 1;
    };
    await go(requested());
    prev.addEventListener('click',() => go(page-1));
    next.addEventListener('click',() => go(page+1));
    window.addEventListener('hashchange',() => {
      if (location.hash.startsWith('#page=')) go(requested());
    });
  } catch {
    restore();
  }
}
if (reader) preview();
