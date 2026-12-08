import type { Page } from '@playwright/test';

/**
 * Stands in for Google Books' Embedded Viewer API (`googleBooksViewer.ts` loads it from
 * www.google.com/books/jsapi.js). Fulfilling that route keeps these tests off the network and
 * deterministic: no publisher preview is fetched, and the "pages" are a plain generated rectangle,
 * never book content.
 *
 *   const google = await installFakeGoogleBooks(page, { delayMs: 300 });
 *   …
 *   google.jsapiRequests()   // how many times the app asked for the viewer library
 *
 * `fail: true` aborts the request instead, which is how a blocked or unreachable Google looks to
 * `loadViewerApi()` (its `script.onerror` path) and drives the reader's error state.
 */
export interface FakeGoogleBooksOptions {
  /** Delay before the viewer reports the sample loaded. Default 0. */
  delayMs?: number;
  /** Abort the library request, as a blocked network would. */
  fail?: boolean;
  /** Page slots the fake sample has. 0 means "no preview for this edition". Default 3. */
  pages?: number;
}

const JSAPI_URL = 'https://www.google.com/books/jsapi.js';
/** One fake page: a 400 × 600 rectangle, tall enough to pass the reader's "is this a scan?" check. */
const PAGE_IMAGE =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><rect width="400" height="600" fill="white" stroke="gray"/></svg>',
  );

export async function installFakeGoogleBooks(page: Page, opts: FakeGoogleBooksOptions = {}) {
  const { delayMs = 0, fail = false, pages = 3 } = opts;
  let requests = 0;

  await page.route(JSAPI_URL, async (route) => {
    requests++;
    if (fail) return route.abort('failed');
    await route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: viewerScript({ delayMs, pages }),
    });
  });

  return { jsapiRequests: () => requests };
}

/** The fake library, as the source the route serves. */
function viewerScript({ delayMs, pages }: { delayMs: number; pages: number }) {
  return `(function () {
  var SLOT = 600;
  var IMAGE = ${JSON.stringify(PAGE_IMAGE)};
  function DefaultViewer(el) {
    this.el = el;
    this.pageId = 'PA1';
  }
  DefaultViewer.prototype.load = function (ids, onNotFound, onSuccess) {
    if (${pages} === 0) return onNotFound();
    var outer = document.createElement('div');
    outer.style.cssText = 'width:100%;height:100%';
    var scroller = document.createElement('div');
    scroller.className = 'overflow-scrolling';
    scroller.style.cssText = 'height:100%;overflow-y:auto';
    for (var i = 0; i < ${pages}; i++) {
      var slot = document.createElement('div');
      slot.style.cssText = 'height:' + SLOT + 'px;display:flex;align-items:center;justify-content:center';
      var display = document.createElement('div');
      display.className = 'pageImageDisplay';
      var img = document.createElement('img');
      img.src = IMAGE;
      display.appendChild(img);
      slot.appendChild(display);
      scroller.appendChild(slot);
    }
    outer.appendChild(scroller);
    this.el.appendChild(outer);
    this.scroller = scroller;
    var self = this;
    setTimeout(function () {
      self.pageId = 'PA1';
      onSuccess();
    }, ${delayMs});
  };
  DefaultViewer.prototype.nextPage = function () {
    if (this.scroller) this.scroller.scrollTop += SLOT;
  };
  DefaultViewer.prototype.previousPage = function () {
    if (this.scroller) this.scroller.scrollTop -= SLOT;
  };
  DefaultViewer.prototype.getPageId = function () {
    return this.pageId;
  };
  DefaultViewer.prototype.goToPageId = function () {};
  DefaultViewer.prototype.resize = function () {};
  DefaultViewer.prototype.zoomIn = function () {};
  DefaultViewer.prototype.zoomOut = function () {};
  window.google = window.google || {};
  window.google.books = {
    DefaultViewer: DefaultViewer,
    load: function () {},
    setOnLoadCallback: function (cb) {
      setTimeout(cb, 0);
    },
  };
})();`;
}
