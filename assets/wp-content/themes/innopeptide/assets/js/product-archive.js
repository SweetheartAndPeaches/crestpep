/**
 * Product Archive Scripts — v1.4.0
 * Handles filtering, sorting, pagination, view toggle
 * @package Innopeptide
 */

var PER_PAGE = 12;
var currentPage = 1;

function getVisibleCards() {
  var cards = Array.from(document.querySelectorAll('.product-card'));
  var checked = {};
  document.querySelectorAll('[data-filter]:checked').forEach(function(cb) {
    var f = cb.dataset.filter;
    if (!checked[f]) checked[f] = [];
    checked[f].push(cb.value);
  });
  // Sync mobile <-> desktop checkboxes
  document.querySelectorAll('[data-filter]').forEach(function(cb) {
    document.querySelectorAll('[data-filter="'+cb.dataset.filter+'"][value="'+cb.value+'"]').forEach(function(o) {
      if (o !== cb) o.checked = cb.checked;
    });
  });
  return cards.filter(function(card) {
    var show = true;
    if (checked.category && checked.category.length) {
      show = show && checked.category.indexOf(card.dataset.category) >= 0;
    }
    if (checked.application && checked.application.length) {
      var apps = card.dataset.applications ? card.dataset.applications.split(',') : [];
      show = show && checked.application.some(function(s) { return apps.indexOf(s) >= 0; });
    }
    return show;
  });
}

function sortCards(cards) {
  var sort = document.getElementById('sortSelect') ? document.getElementById('sortSelect').value : 'popular';
  cards.sort(function(a, b) {
    switch(sort) {
      case 'name-az': return (a.dataset.name||'').localeCompare(b.dataset.name||'');
      case 'name-za': return (b.dataset.name||'').localeCompare(a.dataset.name||'');
      case 'newest': return parseInt(b.dataset.date||0) - parseInt(a.dataset.date||0);
      default: return parseInt(a.dataset.popular||99) - parseInt(b.dataset.popular||99);
    }
  });
  return cards;
}

function applyFilters() {
  currentPage = 1;
  render();
  // Auto-close mobile drawer
  setTimeout(function() {
    var m = document.getElementById('mobileFilter');
    if (m && m.classList.contains('open')) m.classList.remove('open');
  }, 150);
}

function render() {
  var visible = sortCards(getVisibleCards());
  var total = visible.length;
  var totalPages = Math.ceil(total / PER_PAGE);
  if (currentPage > totalPages) currentPage = totalPages || 1;
  var start = (currentPage - 1) * PER_PAGE;
  var end = start + PER_PAGE;

  document.querySelectorAll('.product-card').forEach(function(c) { c.style.display = 'none'; });
  visible.forEach(function(c, i) {
    c.style.display = (i >= start && i < end) ? '' : 'none';
    c.style.animationDelay = ((i - start) * 40) + 'ms';
  });

  var grid = document.getElementById('productGrid');
  if (grid) visible.forEach(function(c) { grid.appendChild(c); });

  var rc = document.getElementById('resultCount');
  if (rc) rc.textContent = total + ' product' + (total !== 1 ? 's' : '');

  var es = document.getElementById('emptyState');
  if (es) es.classList.toggle('hidden', total > 0);

  updateActiveTags();
  renderPagination(totalPages);
}

function updateActiveTags() {
  var container = document.getElementById('activeFilters');
  if (!container) return;
  container.innerHTML = '';
  var any = false;
  var checked = {};
  // Read from desktop sidebar only to avoid duplicates
  var cbs = document.querySelectorAll('aside [data-filter]:checked');
  if (!cbs.length) cbs = document.querySelectorAll('[data-filter]:checked');
  cbs.forEach(function(cb) {
    var f = cb.dataset.filter;
    if (!checked[f]) checked[f] = [];
    if (checked[f].indexOf(cb.value) < 0) {
      checked[f].push(cb.value);
      any = true;
    }
  });
  if (!any) { container.className = 'hidden'; return; }
  container.className = 'hidden lg:flex items-center gap-2 flex-wrap';

  Object.keys(checked).forEach(function(filter) {
    checked[filter].forEach(function(val) {
      // Get readable label from sidebar checkbox
      var label = val;
      var cb = document.querySelector('aside [data-filter="'+filter+'"][value="'+val+'"]');
      if (cb && cb.parentElement) {
        var txt = cb.parentElement.childNodes;
        for (var i = 0; i < txt.length; i++) {
          if (txt[i].nodeType === 3 && txt[i].textContent.trim()) {
            label = txt[i].textContent.trim();
            break;
          }
        }
      }
      var tag = document.createElement('span');
      tag.className = 'filter-tag';
      tag.textContent = label + ' ';
      var x = document.createElement('span');
      x.textContent = '\u00D7'; // Unicode ×
      x.style.cssText = 'font-size:14px;line-height:1;font-weight:bold;margin-left:2px;';
      tag.appendChild(x);
      tag.onclick = function() {
        document.querySelectorAll('[data-filter="'+filter+'"][value="'+val+'"]').forEach(function(c){c.checked=false;});
        applyFilters();
      };
      container.appendChild(tag);
    });
  });
}

function renderPagination(totalPages) {
  var container = document.getElementById('pagination');
  if (!container) return;
  container.innerHTML = '';
  if (totalPages <= 1) return;

  var prev = document.createElement('button');
  prev.className = 'page-btn';
  prev.innerHTML = '\u2039'; // ‹
  prev.disabled = currentPage <= 1;
  prev.onclick = function() { currentPage--; render(); scrollToGrid(); };
  container.appendChild(prev);

  for (var i = 1; i <= totalPages; i++) {
    var btn = document.createElement('button');
    btn.className = 'page-btn' + (i === currentPage ? ' active' : '');
    btn.textContent = i;
    btn.onclick = (function(p) { return function() { currentPage = p; render(); scrollToGrid(); }; })(i);
    container.appendChild(btn);
  }

  var next = document.createElement('button');
  next.className = 'page-btn';
  next.innerHTML = '\u203A'; // ›
  next.disabled = currentPage >= totalPages;
  next.onclick = function() { currentPage++; render(); scrollToGrid(); };
  container.appendChild(next);
}

function scrollToGrid() {
  var grid = document.getElementById('productGrid');
  if (grid) window.scrollTo({top: grid.offsetTop - 100, behavior: 'smooth'});
}

function clearAllFilters() {
  document.querySelectorAll('[data-filter]').forEach(function(cb){cb.checked=false;});
  applyFilters();
}

function setView(mode) {
  var grid = document.getElementById('productGrid');
  if (!grid) return;
  document.querySelectorAll('.view-btn').forEach(function(b){
    b.classList.remove('bg-white','shadow-sm','text-primary');
    b.classList.add('text-secondary');
  });
  if (mode === 'grid') {
    grid.className = 'grid grid-cols-2 lg:grid-cols-3 gap-5';
    var gb = document.getElementById('viewGrid');
    if (gb) { gb.classList.add('bg-white','shadow-sm','text-primary'); gb.classList.remove('text-secondary'); }
  } else {
    grid.className = 'grid grid-cols-1 gap-5';
    var lb = document.getElementById('viewList');
    if (lb) { lb.classList.add('bg-white','shadow-sm','text-primary'); lb.classList.remove('text-secondary'); }
  }
}

// Init
(function(){
  var gb = document.getElementById('viewGrid');
  if (gb) gb.classList.add('bg-white','shadow-sm','text-primary');
  render();
})();



/* ── Show More / Less for Application tags ── */
function toggleAppMore(btn) {
  var container = btn.parentElement;
  var extras = container.querySelectorAll('.app-extra');
  var expanded = btn.dataset.expanded === '1';

  extras.forEach(function(el) { el.classList.toggle('hidden', expanded); });
  btn.dataset.expanded = expanded ? '0' : '1';

  // Update label via the dedicated span (avoids text-node confusion with SVG)
  var textSpan = btn.querySelector('.app-more-text');
  if (textSpan) {
    textSpan.textContent = expanded ? ('Show ' + extras.length + ' more') : 'Show less';
  }

  // Rotate icon: swap svg path is complex — just toggle a CSS class
  btn.classList.toggle('app-more-expanded', !expanded);
}
