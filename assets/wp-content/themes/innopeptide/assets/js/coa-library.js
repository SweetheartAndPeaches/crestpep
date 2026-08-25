/**
 * COA Library — Real AJAX implementation
 * Uses inn_filter_coas endpoint via innAjax global (set in functions.php)
 *
 * @package Innopeptide
 * @since 1.4.1
 */

/* ── State ── */
var coaState = {
  product : 'all',
  search  : '',
  sort    : 'date-new',
  page    : 1,
  perPage : 10,
  loading : false,
};

/* ── Fetch from AJAX ── */
function coaFetch() {
  if (coaState.loading) return;
  if (typeof innAjax === 'undefined' || !innAjax.url) {
    console.error('[COA] innAjax not defined — check wp_localize_script');
    document.getElementById('coaBody').innerHTML =
      '<div style="padding:40px;text-align:center;color:#ba1a1a;font-size:14px">Configuration error. Please refresh the page.</div>';
    return;
  }

  coaState.loading = true;
  var body    = document.getElementById('coaBody');
  var emptyEl = document.getElementById('coaEmpty');
  var pageInfo = document.getElementById('pageInfo');
  var pg      = document.getElementById('pagination');

  body.innerHTML = '<div style="padding:40px;text-align:center;color:#515f74;font-size:14px">Loading\u2026</div>';
  if (emptyEl) emptyEl.classList.add('hidden');

  var data = new FormData();
  data.append('action',   'inn_filter_coas');
  data.append('nonce',    innAjax.nonce);
  data.append('product',  coaState.product === 'all' ? '' : coaState.product);
  data.append('search',   coaState.search);
  data.append('page',     coaState.page);
  data.append('per_page', coaState.perPage);

  fetch(innAjax.url, { method: 'POST', body: data })
    .then(function(r) {
      return r.text().then(function(txt) {
        try { return JSON.parse(txt); }
        catch(e) {
          console.error('[COA] Non-JSON response:', txt.substring(0, 300));
          throw new Error('Invalid JSON response from server');
        }
      });
    })
    .then(function(res) {
      coaState.loading = false;
      if (!res.success) {
        body.innerHTML = '<div style="padding:40px;text-align:center;color:#ba1a1a;font-size:14px">Error loading COAs. Please try again.</div>';
        return;
      }
      var d = res.data;

      if (!d.html || d.total === 0) {
        body.innerHTML = '';
        if (emptyEl) emptyEl.classList.remove('hidden');
        if (pageInfo) pageInfo.textContent = '0 results';
        if (pg) pg.innerHTML = '';
        return;
      }

      if (emptyEl) emptyEl.classList.add('hidden');
      body.innerHTML = d.html;

      var start = (coaState.page - 1) * coaState.perPage;
      var end   = Math.min(start + coaState.perPage, d.total);
      if (pageInfo) pageInfo.textContent = 'Showing ' + (start + 1) + '\u2013' + end + ' of ' + d.total;

      if (pg) renderCoaPagination(pg, coaState.page, d.pages);
    })
    .catch(function(err) {
      coaState.loading = false;
      console.error('[COA] Fetch error:', err.message || err);
      body.innerHTML = '<div style="padding:40px;text-align:center;color:#ba1a1a;font-size:14px">Failed to load COAs — ' + (err.message || 'network error') + '</div>';
    });
}

/* ── Pagination renderer ── */
function renderCoaPagination(container, current, total) {
  if (total <= 1) { container.innerHTML = ''; return; }
  var btns = '';
  // v1.9.0: Material Symbols font removed — use inline SVG
  var svgLeft  = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 -960 960 960" fill="currentColor"><path d="M560-240 320-480l240-240 56 56-184 184 184 184-56 56Z"/></svg>';
  var svgRight = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 -960 960 960" fill="currentColor"><path d="M504-480 320-664l56-56 240 240-240 240-56-56 184-184Z"/></svg>';
  btns += '<button class="pg-btn" onclick="coaGoPage(' + (current - 1) + ')"' + (current <= 1 ? ' disabled' : '') + ' aria-label="Previous page">' + svgLeft + '</button>';

  var pages = [];
  if (total <= 7) {
    for (var i = 1; i <= total; i++) pages.push(i);
  } else {
    pages.push(1);
    if (current > 3) pages.push('...');
    for (var i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i);
    if (current < total - 2) pages.push('...');
    pages.push(total);
  }

  pages.forEach(function(p) {
    if (p === '...') {
      btns += '<span class="text-xs text-secondary px-1">\u2026</span>';
    } else {
      btns += '<button class="pg-btn' + (p === current ? ' pg-active' : '') + '" onclick="coaGoPage(' + p + ')">' + p + '</button>';
    }
  });

  btns += '<button class="pg-btn" onclick="coaGoPage(' + (current + 1) + ')"' + (current >= total ? ' disabled' : '') + ' aria-label="Next page">' + svgRight + '</button>';
  container.innerHTML = btns;
}

/* ── Public API ── */
function setProd(prod, btn) {
  coaState.product = prod;
  coaState.page    = 1;
  document.querySelectorAll('.fp').forEach(function(b) { b.classList.remove('on'); });
  if (btn) btn.classList.add('on');
  coaFetch();
}

function coaGoPage(n) {
  coaState.page = n;
  coaFetch();
  var bodyEl = document.getElementById('coaBody');
  if (bodyEl) bodyEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ── Search + Sort listeners ── */
(function() {
  var searchEl = document.getElementById('coaSearch');
  var sortEl   = document.getElementById('sortSel');
  var timer;

  if (searchEl) {
    searchEl.addEventListener('input', function() {
      clearTimeout(timer);
      timer = setTimeout(function() {
        coaState.search = searchEl.value;
        coaState.page   = 1;
        coaFetch();
      }, 350);
    });
  }

  if (sortEl) {
    sortEl.addEventListener('change', function() {
      coaState.sort = sortEl.value;
      coaState.page = 1;
      coaFetch();
    });
  }

  var perPageEl = document.getElementById('perPageSel');
  if (perPageEl) {
    perPageEl.addEventListener('change', function() {
      coaState.perPage = parseInt(perPageEl.value) || 10;
      coaState.page    = 1;
      coaFetch();
    });
  }
})();

/* ── Scroll reveal ── */
var obs = new IntersectionObserver(function(es) {
  es.forEach(function(e) {
    if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); }
  });
}, { threshold: 0.06, rootMargin: '0px 0px -30px 0px' });
document.querySelectorAll('.reveal').forEach(function(el) { obs.observe(el); });

/* ── Init ── */
coaFetch();
