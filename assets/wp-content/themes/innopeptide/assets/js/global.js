/**
 * Innopeptide Global Scripts
 * @package Innopeptide
 * @since 1.1.0
 */

/* ── Overlay open helper (used by header.php) ── */
function innOpenOverlay(id) {
  var el = document.getElementById(id);
  if (!el) return;
  el.classList.add('open');
  if (el.getAttribute('aria-hidden')) el.setAttribute('aria-hidden', 'false');

  // Focus trap setup
  setTimeout(function() {
    var focusable = el.querySelectorAll('input, button, a, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (focusable.length) focusable[0].focus();
  }, 100);

  // Close on overlay click
  el.addEventListener('click', function handler(e) {
    if (e.target === el) {
      innCloseOverlay(id);
      el.removeEventListener('click', handler);
    }
  });
}

function innCloseOverlay(id) {
  var el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('open');
  if (el.getAttribute('aria-hidden') !== null) el.setAttribute('aria-hidden', 'true');
}

/* ── Keyboard shortcuts ── */
document.addEventListener('keydown', function(e) {
  // "/" to open search
  if (e.key === '/' && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)) {
    e.preventDefault();
    innOpenOverlay('innSearch');
    setTimeout(function() {
      var input = document.querySelector('.inn-search-input');
      if (input) input.focus();
    }, 100);
  }

  // Escape to close overlays
  if (e.key === 'Escape') {
    innCloseOverlay('innSearch');
    innCloseOverlay('innDrawer');
    innCloseOverlay('innQuote');
  }

  // Tab key focus trap for open overlays
  if (e.key === 'Tab') {
    var openOverlay = document.querySelector('.inn-drawer-overlay.open, .inn-search-overlay.open');
    if (openOverlay) {
      var focusable = openOverlay.querySelectorAll('input:not([tabindex="-1"]), button:not([tabindex="-1"]), a:not([tabindex="-1"]), select, textarea, [tabindex]:not([tabindex="-1"])');
      if (focusable.length === 0) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }
});

/* ── Language dropdown close on outside click ── */
document.addEventListener('click', function(e) {
  if (!e.target.closest('.inn-lang-wrap')) {
    document.querySelectorAll('.inn-lang-wrap.open').forEach(function(w) {
      w.classList.remove('open');
    });
  }
});

/* ── Cookie consent ── */
(function() {
  if (!localStorage.getItem('inn_consent')) {
    setTimeout(function() {
      var c = document.getElementById('innCookie');
      if (c) c.style.display = 'block';
    }, 1500);
  }
})();

/* ── FAQ Accordion (keyboard accessible) ── */
function toggleFaq(btn) {
  var item = btn.closest('.faq-item');
  var wasOpen = item.classList.contains('open');
  document.querySelectorAll('.faq-item.open').forEach(function(el) { el.classList.remove('open'); });
  if (!wasOpen) {
    item.classList.add('open');
    // Set ARIA
    btn.setAttribute('aria-expanded', 'true');
    var answer = item.querySelector('.faq-answer');
    if (answer) answer.setAttribute('aria-hidden', 'false');
  } else {
    btn.setAttribute('aria-expanded', 'false');
    var answer = item.querySelector('.faq-answer');
    if (answer) answer.setAttribute('aria-hidden', 'true');
  }
}

// Make FAQ buttons keyboard navigable
document.addEventListener('DOMContentLoaded', function() {
  document.querySelectorAll('.faq-item button').forEach(function(btn) {
    btn.setAttribute('aria-expanded', 'false');
    var answer = btn.closest('.faq-item').querySelector('.faq-answer');
    if (answer) {
      var id = 'faq-' + Math.random().toString(36).substr(2, 6);
      answer.setAttribute('id', id);
      answer.setAttribute('role', 'region');
      answer.setAttribute('aria-hidden', 'true');
      btn.setAttribute('aria-controls', id);
    }
  });
});

/* ── Intersection Observer for reveal animations ── */
(function() {
  var obs = new IntersectionObserver(function(entries) {
    entries.forEach(function(e) {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        obs.unobserve(e.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

  document.querySelectorAll('.reveal').forEach(function(el) { obs.observe(el); });

  document.querySelectorAll('.stat-number').forEach(function(el) {
    var statObs = new IntersectionObserver(function(entries) {
      entries.forEach(function(e) {
        if (e.isIntersecting) {
          e.target.style.opacity = '1';
          e.target.classList.add('animate-fade-up');
          statObs.unobserve(e.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    statObs.observe(el);
  });
})();

/* ── Marquee: JS-driven for seamless infinite scroll ──
   PHP outputs 1 copy → JS clones it → inner slides left
   at constant speed, resetting seamlessly each loop.      */
(function () {
  var wrap  = document.querySelector('.inn-trust');        // clips overflow
  var inner = document.querySelector('.inn-trust-inner');  // moves
  var track = document.querySelector('.inn-marquee');      // original 1 copy
  if (!wrap || !inner || !track) return;

  // Clone so we have [original][clone] side by side for seamless loop
  inner.appendChild(track.cloneNode(true));

  var pos   = 0;
  var speed = 0.6; // px per frame  ≈ 36px/s at 60 fps
  var raf;

  function step() {
    pos -= speed;
    var w = track.offsetWidth;   // width of 1 copy (measured after layout)
    if (w > 0 && Math.abs(pos) >= w) pos += w;
    inner.style.transform = 'translateX(' + Math.round(pos) + 'px)';
    raf = requestAnimationFrame(step);
  }

  function pause()  { cancelAnimationFrame(raf); }
  function resume() { raf = requestAnimationFrame(step); }

  // Pause on pointer-hover only (touch devices keep scrolling)
  wrap.addEventListener('mouseenter', pause);
  wrap.addEventListener('mouseleave', resume);

  // Start only after fonts are ready so offsetWidth is accurate
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(resume);
  } else {
    resume();
  }
})();

/* ── Batch Verify (COA Library + Product Page) ── */
(function () {
  // Inject result modal once into body
  function ensureModal() {
    if (document.getElementById('innBatchModal')) return;
    var modal = document.createElement('div');
    modal.id = 'innBatchModal';
    modal.style.cssText = 'display:none;position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);backdrop-filter:blur(4px);align-items:center;justify-content:center';
    modal.onclick = function(e) { if (e.target === modal) innBatchClose(); };
    modal.innerHTML = [
      '<div style="background:#fff;border-radius:20px;padding:32px;max-width:480px;width:calc(100% - 40px);box-shadow:0 24px 64px rgba(0,0,0,.2);position:relative">',
        '<button onclick="innBatchClose()" style="position:absolute;top:16px;right:16px;background:#f2f4f6;border:none;border-radius:8px;width:32px;height:32px;cursor:pointer;font-size:16px;color:#515f74">✕</button>',
        '<div id="innBatchResult"></div>',
      '</div>'
    ].join('');
    document.body.appendChild(modal);
  }

  window.innBatchClose = function () {
    var m = document.getElementById('innBatchModal');
    if (m) { m.style.display = 'none'; document.body.style.overflow = ''; }
  };

  window.innVerifyBatch = function (inputEl, btnEl) {
    var batch = (inputEl ? inputEl.value : '').trim();
    if (!batch) { if (inputEl) inputEl.focus(); return; }
    if (!window.innAjax) return;

    ensureModal();
    var modal  = document.getElementById('innBatchModal');
    var result = document.getElementById('innBatchResult');
    result.innerHTML = '<p style="text-align:center;color:#515f74;font-size:14px;padding:16px 0">Searching…</p>';
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    if (btnEl) { btnEl.disabled = true; btnEl.textContent = '…'; }

    var fd = new FormData();
    fd.append('action', 'inn_verify_batch');
    fd.append('nonce',  innAjax.nonce);
    fd.append('batch',  batch);

    fetch(innAjax.url, { method: 'POST', body: fd })
      .then(function(r) { return r.json(); })
      .then(function(res) {
        if (btnEl) { btnEl.disabled = false; btnEl.textContent = 'Verify'; }
        if (res.success) {
          var d = res.data;
          var isVerified = d.status !== 'pending';
          var color  = isVerified ? '#1976d2' : '#d97706';
          var icon   = isVerified ? '✅' : '⏳';
          var label  = isVerified ? 'Verified' : 'Pending';
          result.innerHTML = [
            '<div style="text-align:center;margin-bottom:20px">',
              '<div style="font-size:48px;margin-bottom:8px">' + icon + '</div>',
              '<span style="display:inline-block;background:' + (isVerified ? '#dcfce7' : '#fef9c3') + ';color:' + color + ';font-size:11px;font-weight:800;padding:4px 12px;border-radius:99px;letter-spacing:.06em;text-transform:uppercase">' + label + '</span>',
            '</div>',
            '<table style="width:100%;border-collapse:collapse;font-size:13px">',
              row('Batch', '<span style="font-family:monospace;font-weight:700">' + esc(d.batch) + '</span>'),
              d.product  ? row('Product',   esc(d.product))  : '',
              d.purity   ? row('Purity',    '<strong style="color:' + color + '">' + esc(d.purity) + '</strong>') : '',
              d.method   ? row('Method',    esc(d.method))   : '',
              d.lab      ? row('Lab',       esc(d.lab))      : '',
              d.test_date? row('Test Date', esc(d.test_date)): '',
            '</table>',
            d.pdf_url ? '<a href="' + esc(d.pdf_url) + '" target="_blank" rel="noopener" style="display:block;margin-top:16px;text-align:center;background:#235497;color:#fff;padding:10px 20px;border-radius:10px;font-size:13px;font-weight:700;text-decoration:none">Download Full COA Report</a>' : '',
          ].join('');
        } else {
          result.innerHTML = [
            '<div style="text-align:center">',
              '<div style="font-size:48px;margin-bottom:8px">❌</div>',
              '<p style="font-weight:700;color:#dc2626;font-size:16px">Not Found</p>',
              '<p style="color:#515f74;font-size:13px;line-height:1.5">' + esc((res.data && res.data.message) || 'No COA found.') + '</p>',
            '</div>'
          ].join('');
        }
      })
      .catch(function() {
        if (btnEl) { btnEl.disabled = false; btnEl.textContent = 'Verify'; }
        result.innerHTML = '<p style="text-align:center;color:#dc2626;font-size:13px">Network error. Please try again.</p>';
      });
  };

  function row(label, val) {
    return '<tr><td style="padding:7px 0;color:#515f74;width:90px">' + label + '</td><td style="padding:7px 0;font-weight:600;color:#191c1e">' + val + '</td></tr>';
  }
  function esc(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  // Wire up any .inn-batch-verify-btn buttons that have a sibling input
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-verify-btn]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var input = document.querySelector('[data-verify-input="' + btn.dataset.verifyBtn + '"]');
        innVerifyBatch(input, btn);
      });
    });
  });
})();

/* ─── Form Settings: apply label/placeholder/required overrides ───────────
 * Reads innAjax.formSettings (injected by inc/form-settings.php via filter)
 * and applies them to matching form fields on page load.
 *
 * Key format:  inn_fs_{form}_{field}_label       → sets <label> text
 *              inn_fs_{form}_{field}_placeholder  → sets input placeholder
 *              inn_fs_{form}_{field}_required     → '1'=required, '0'=optional
 *
 * The data-inn-fs attribute on each label/input links it to its setting key.
 * ─────────────────────────────────────────────────────────────────────── */
(function () {
  if (typeof innAjax === 'undefined' || !innAjax.formSettings) return;
  var fs = innAjax.formSettings;

  Object.keys(fs).forEach(function (key) {
    var val = fs[key];
    if (!val) return;

    // Label override: <label data-inn-fs-label="inn_fs_contact_general_name_label">
    var labelEls = document.querySelectorAll('[data-inn-fs-label="' + key + '"]');
    labelEls.forEach(function (el) { el.textContent = val; });

    // Placeholder override: <input data-inn-fs-ph="inn_fs_contact_general_name_placeholder">
    var phEls = document.querySelectorAll('[data-inn-fs-ph="' + key + '"]');
    phEls.forEach(function (el) { el.placeholder = val; });

    // Required override: <input data-inn-fs-req="inn_fs_contact_general_name_required">
    var reqKey = key.replace(/_placeholder$|_label$/, '_required');
    if (key.substr(-9) === '_required') {
      var reqEls = document.querySelectorAll('[data-inn-fs-req="' + key + '"]');
      reqEls.forEach(function (el) {
        if (val === '1') { el.required = true;  el.setAttribute('required', ''); }
        else             { el.required = false; el.removeAttribute('required'); }
      });
    }
  });
}());

/* ════════════════════════════════════════════════════════════
   GET QUOTE MODAL — submit to the inquiry backend (inn_submit_quote)
   Available site-wide (modal lives in header on every page).
   ════════════════════════════════════════════════════════════ */
function innSubmitQuote(btn) {
  var box = document.getElementById('innQuoteForm');
  if (!box || typeof innAjax === 'undefined') return;

  function field(k) {
    var el = box.querySelector('[data-q="' + k + '"]');
    if (!el) return '';
    return el.type === 'checkbox' ? el.checked : el.value.trim();
  }

  var name = field('name'), email = field('email'), message = field('message'), consent = field('consent');

  // Validation: name, email, message required + consent checked
  var firstBad = null;
  ['name', 'email', 'message'].forEach(function (k) {
    var el = box.querySelector('[data-q="' + k + '"]');
    if (el && !el.value.trim() && !firstBad) firstBad = el;
  });
  if (!consent && !firstBad) firstBad = box.querySelector('[data-q="consent"]');
  if (firstBad) {
    firstBad.focus();
    if (firstBad.type !== 'checkbox') {
      firstBad.style.borderColor = '#ba1a1a';
      firstBad.addEventListener('focus', function h() { this.style.borderColor = ''; this.removeEventListener('focus', h); });
    }
    return;
  }

  var orig = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Sending...';

  var product = field('product');
  var fullMsg = product ? ('Product of interest: ' + product + '\n\n' + message) : message;

  var fd = new FormData();
  fd.append('action', 'inn_submit_quote');
  fd.append('nonce', innAjax.nonce);
  fd.append('name', name);
  fd.append('email', email);
  fd.append('phone', field('phone'));
  fd.append('product_id', '0');
  fd.append('product', product);   // 手填产品名 → 后端落库 + AI 报价上下文
  fd.append('message', fullMsg);
  fd.append('source', 'quote_modal');
  fd.append('page_url', window.location.href);
  fd.append('referrer', document.referrer || '');

  fetch(innAjax.url, { method: 'POST', body: fd })
    .then(function (r) { return r.json(); })
    .then(function (res) {
      btn.disabled = false;
      btn.textContent = orig;
      if (res && res.success) {
        var ref = (res.data && res.data.ref) ? String(res.data.ref) : '';
        var checkSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 -960 960 960" fill="#16a34a"><path d="m424-312 282-282-56-56-226 226-114-114-56 56 170 170Zm56 232q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Z"/></svg>';
        box.innerHTML =
          '<div style="text-align:center;padding:26px 8px">' +
            '<div style="width:56px;height:56px;background:#eff6ff;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 14px">' + checkSvg + '</div>' +
            '<h3 style="font-size:18px;font-weight:800;color:#235497;margin:0 0 6px;font-family:\'Plus Jakarta Sans\',sans-serif">Request Sent!</h3>' +
            '<p style="font-size:13.5px;color:#707978;margin:0;line-height:1.5">Our team will get back to you within 24 business hours.' +
            (ref ? '<br><span style="font-size:12px;color:#9aa0a6">Reference: ' + ref.replace(/[<>&"]/g, '') + '</span>' : '') +
            '</p>' +
          '</div>';
      } else {
        innQuoteError(box, (res && res.data && res.data.message) || 'Submission failed. Please try again.');
      }
    })
    .catch(function () {
      btn.disabled = false;
      btn.textContent = orig;
      innQuoteError(box, 'Network error. Please try again.');
    });
}

function innQuoteError(box, msg) {
  var ex = box.querySelector('.inn-q-err');
  if (ex) ex.remove();
  var d = document.createElement('div');
  d.className = 'inn-q-err';
  d.style.cssText = 'background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:10px 14px;margin-bottom:14px;font-size:13px;color:#991b1b';
  d.textContent = msg;
  box.insertBefore(d, box.firstChild);
  setTimeout(function () { if (d.parentNode) d.remove(); }, 8000);
}

/* ── TranslatePress ALD popup: inject styles (cache-proof) + make it usable ──
   Styles are injected here (not in style.css) so they update with this JS file,
   surviving CSS-file caching. Also forces the language list visible (TP hides it)
   and removes the currently-selected language from the list. */
(function () {
  var CSS = `#trp_ald_modal_popup.trp_ald_modal,
#trp_ald_modal_popup{
    position:fixed !important;
    top:50% !important; left:50% !important; right:auto !important; bottom:auto !important;
    transform:translate(-50%,-50%) !important;
    margin:0 !important;
    width:calc(100vw - 36px) !important; max-width:420px !important;
    max-height:92vh !important; overflow-y:auto !important;
    box-sizing:border-box !important;
    padding:30px 28px 20px !important;
    background:#ffffff !important; border:0 !important; border-radius:20px !important;
    z-index:999999 !important;
    font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC',sans-serif !important;
    -webkit-font-smoothing:antialiased !important; -moz-osx-font-smoothing:grayscale !important;
    box-shadow:0 18px 44px -16px rgba(20,40,80,.26), 0 0 0 100vmax rgba(18,32,56,.48) !important;
    -webkit-tap-highlight-color:transparent;
}
/* blue line-globe + lighter, crisper title */
#trp_ald_modal_popup #trp_ald_popup_text{
    font-size:16px !important; line-height:1.5 !important; font-weight:600 !important; letter-spacing:-0.1px !important;
    color:#1c2c4c !important; text-align:center !important; margin:0 0 18px !important; padding:0 !important;
}
#trp_ald_modal_popup #trp_ald_popup_text::before{
    content:'' !important; display:block !important; width:40px !important; height:40px !important; margin:0 auto 14px !important;
    background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%232563eb' stroke-width='1.5' stroke-linecap='round'%3E%3Ccircle cx='12' cy='12' r='9'/%3E%3Cellipse cx='12' cy='12' rx='3.8' ry='9'/%3E%3Cline x1='3' y1='12' x2='21' y2='12'/%3E%3Cline x1='5' y1='7' x2='19' y2='7'/%3E%3Cline x1='5' y1='17' x2='19' y2='17'/%3E%3C/svg%3E") center/contain no-repeat !important;
}
#trp_ald_modal_popup .trp_ald_select_and_button{ display:flex !important; flex-direction:column !important; gap:11px !important; margin:0 !important; }
#trp_ald_modal_popup .trp_ald_ls_container,
#trp_ald_modal_popup #trp_ald_popup_select_container{ width:100% !important; margin:0 !important; float:none !important; }
/* SELECTED language — soft blue, light weight, check */
#trp_ald_modal_popup .trp-ls-shortcode-current-language{
    display:flex !important; align-items:center !important; gap:11px !important;
    width:100% !important; box-sizing:border-box !important;
    padding:12px 15px !important; margin:0 0 7px !important;
    background:#f1f6fe !important; border:1px solid #c5d9f6 !important; border-radius:11px !important;
    font-size:14.5px !important; font-weight:600 !important; color:#1c2c4c !important; cursor:default !important;
}
#trp_ald_modal_popup .trp-ls-shortcode-current-language::after{
    content:'' !important; width:21px !important; height:21px !important; margin-left:auto !important; flex:0 0 auto !important;
    background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Ccircle cx='12' cy='12' r='11' fill='%232563eb'/%3E%3Cpath d='M6.8 12.4 10.2 15.8 17 9' fill='none' stroke='%23ffffff' stroke-width='2.1' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/contain no-repeat !important;
}
/* OTHER languages — light card, rows + dividers + chevrons (forced visible via JS) */
#trp_ald_modal_popup .trp-ls-shortcode-language{
    display:block !important; position:static !important;
    width:100% !important; box-sizing:border-box !important;
    max-height:228px !important; overflow-y:auto !important; overflow-x:hidden !important;
    margin:0 !important; padding:0 !important;
    background:#fff !important; border:1px solid #e7ebf2 !important; border-radius:11px !important; box-shadow:none !important;
}
#trp_ald_modal_popup .trp-ald-popup-select{
    display:flex !important; align-items:center !important; gap:11px !important;
    width:100% !important; box-sizing:border-box !important;
    padding:12px 15px !important; margin:0 !important; border-radius:0 !important;
    border-top:1px solid #f0f2f7 !important;
    font-size:14.5px !important; font-weight:500 !important; color:#1c2c4c !important;
    cursor:pointer !important; transition:background .15s ease !important;
}
#trp_ald_modal_popup .trp-ls-shortcode-language .trp-ald-popup-select:first-child{ border-top:0 !important; }
#trp_ald_modal_popup .trp-ald-popup-select:hover{ background:#f6f9fe !important; }
#trp_ald_modal_popup .trp-ald-popup-select::after{
    content:'' !important; width:7px !important; height:7px !important; margin-left:auto !important; flex:0 0 auto !important;
    border-top:2px solid #c7cdd8 !important; border-right:2px solid #c7cdd8 !important; transform:rotate(45deg) !important;
}
/* flags */
#trp_ald_modal_popup .trp-flag-image{
    width:23px !important; height:17px !important; border-radius:2px !important;
    box-shadow:0 0 0 1px rgba(0,0,0,.05) !important; flex:0 0 auto !important; vertical-align:middle !important;
}
#trp_ald_modal_popup .trp-ls-shortcode-language::-webkit-scrollbar{ width:6px; }
#trp_ald_modal_popup .trp-ls-shortcode-language::-webkit-scrollbar-thumb{ background:rgba(35,84,151,.18); border-radius:3px; }
/* CHANGE button — vivid blue, SLIMMER + lighter weight + translate icon */
#trp_ald_modal_popup .trp_ald_button{ margin:3px 0 0 !important; width:100% !important; }
#trp_ald_modal_popup #trp_ald_popup_change_language{
    display:flex !important; align-items:center !important; justify-content:center !important; gap:9px !important;
    width:100% !important; box-sizing:border-box !important;
    padding:12px 18px !important; margin:0 !important;
    background:#2563eb !important; color:#fff !important; text-align:center !important; text-decoration:none !important;
    font-size:14.5px !important; font-weight:600 !important; letter-spacing:.1px !important; border:0 !important; border-radius:10px !important;
    box-shadow:0 6px 16px -6px rgba(37,99,235,.45) !important; transition:background .15s ease, box-shadow .15s ease !important;
}
#trp_ald_modal_popup #trp_ald_popup_change_language::before{
    content:'' !important; width:18px !important; height:18px !important; flex:0 0 auto !important; opacity:.95 !important;
    background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%23ffffff'%3E%3Cpath d='M12.87 15.07l-2.54-2.51.03-.03A17.52 17.52 0 0014.07 6H17V4h-7V2H8v2H1v2h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z'/%3E%3C/svg%3E") center/contain no-repeat !important;
}
#trp_ald_modal_popup #trp_ald_popup_change_language:hover{ background:#1d4ed8 !important; box-shadow:0 8px 20px -6px rgba(37,99,235,.5) !important; }
/* CLOSE link — no underline, light */
#trp_ald_modal_popup #trp_ald_x_button_and_textarea{
    display:flex !important; align-items:center !important; justify-content:center !important; gap:7px !important;
    margin:15px 0 2px !important; padding:0 !important; text-decoration:none !important; cursor:pointer !important;
}
#trp_ald_modal_popup #trp_ald_x_button_textarea{ font-size:13px !important; font-weight:500 !important; color:#9aa3b2 !important; text-decoration:none !important; transition:color .15s ease !important; }
#trp_ald_modal_popup #trp_ald_x_button_and_textarea:hover #trp_ald_x_button_textarea{ color:#1c2c4c !important; }
#trp_ald_modal_popup #trp_ald_x_button{ width:14px !important; height:14px !important; position:relative !important; display:inline-block !important; text-decoration:none !important; }
#trp_ald_modal_popup #trp_ald_x_button::before{ content:'✕'; position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:12px; color:#9aa3b2; line-height:1; }
@media (max-width:480px){
    #trp_ald_modal_popup.trp_ald_modal, #trp_ald_modal_popup{ padding:26px 20px 16px !important; border-radius:16px !important; }
    #trp_ald_modal_popup #trp_ald_popup_text{ font-size:15px !important; }
    #trp_ald_modal_popup .trp-ls-shortcode-language{ max-height:204px !important; }
}
@media (prefers-reduced-motion:reduce){ #trp_ald_modal_popup #trp_ald_popup_change_language{ transition:none !important; } }`;

  function injectCSS() {
    if (document.getElementById('inn-ald-style')) return;
    var s = document.createElement('style');
    s.id = 'inn-ald-style';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  var wired = false;
  function run() {
    var p = document.getElementById('trp_ald_modal_popup');
    if (!p) return;
    try {
      // make sure no wrapper clips the list
      ['.trp_ald_ls_container', '#trp_ald_popup_select_container'].forEach(function (sel) {
        var c = p.querySelector(sel);
        if (c) { c.style.setProperty('overflow', 'visible', 'important'); c.style.setProperty('height', 'auto', 'important'); c.style.setProperty('max-height', 'none', 'important'); }
      });
      // force the language list FULLY visible (TP may hide it via display/position/visibility/height)
      var list = p.querySelector('.trp-ls-shortcode-language');
      if (list) {
        var rev = { display: 'block', position: 'static', visibility: 'visible', opacity: '1', height: 'auto', 'max-height': '240px', width: '100%', 'overflow-x': 'hidden', 'overflow-y': 'auto' };
        for (var k in rev) { if (list.style.getPropertyValue(k) !== rev[k]) list.style.setProperty(k, rev[k], 'important'); }
      }
      // hide the currently-selected language from the list (no duplicate)
      var cur = p.querySelector('.trp-ls-shortcode-current-language');
      var lang = cur ? cur.getAttribute('data-trp-ald-selected-language') : null;
      var items = p.querySelectorAll('.trp-ald-popup-select');
      for (var i = 0; i < items.length; i++) {
        var want = (lang && items[i].getAttribute('data-trp-ald-selected-language') === lang) ? 'none' : 'flex';
        if (items[i].style.display !== want) items[i].style.setProperty('display', want, 'important');
      }
      if (!wired) { wired = true; p.addEventListener('click', function () { setTimeout(run, 40); }); }
    } catch (e) {}
  }

  function init() {
    injectCSS();
    run();
    var n = 0, t = setInterval(function () { run(); if (++n > 40) clearInterval(t); }, 250);
  }
  if (document.readyState !== 'loading') init();
  else document.addEventListener('DOMContentLoaded', init);
})();

/* ════════════════════════════════════════════════════════════
   防止重复点击 / 重复提交 —— 通用按钮守卫 (data-inn-once)
   用法：给任意按钮或链接加上 data-inn-once 即可：
     <button data-inn-once onclick="doThing()">提交</button>
     <a href="..." data-inn-once="4000">下载</a>   // 自定义锁定毫秒数
   首次点击放行，锁定窗口内（默认 2500ms）的后续点击被拦截，到点自动解锁；
   异步流程也可在完成后手动 innUnlock(el) 提前解锁。
   注：询盘表单的提交按钮已各自禁用 + 服务端幂等去重，通常无需再加此属性。
   ════════════════════════════════════════════════════════════ */
(function () {
  var DEFAULT_MS = 2500;

  function lock(el, ms) {
    if (!el) return;
    el.__innLocked = true;
    el.setAttribute('aria-busy', 'true');
    if (el.__innTimer) clearTimeout(el.__innTimer);
    el.__innTimer = setTimeout(function () { unlock(el); }, ms || DEFAULT_MS);
  }
  function unlock(el) {
    if (!el) return;
    el.__innLocked = false;
    el.removeAttribute('aria-busy');
    if (el.__innTimer) { clearTimeout(el.__innTimer); el.__innTimer = null; }
  }

  // 捕获阶段拦截：第二次点击在到达元素自身 onclick 之前就被挡掉
  document.addEventListener('click', function (e) {
    var el = (e.target && e.target.closest) ? e.target.closest('[data-inn-once]') : null;
    if (!el) return;
    if (el.__innLocked) {                       // 已锁定 → 拦截重复点击
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    var ms = parseInt(el.getAttribute('data-inn-once'), 10);
    lock(el, ms > 0 ? ms : DEFAULT_MS);          // 首次点击放行并锁定
  }, true);

  // 供需要按异步结果控制锁的场景使用
  window.innLock = lock;
  window.innUnlock = unlock;
})();

/* ════════════════════════════════════════════════════════════
   联系方式按访客绑定：自 v2.5.0 起改由服务端「三个独立池」(inn_pool_*)
   直接渲染悬浮按钮 href（Cookie 固定，无需前端 JS 改写），
   旧的 window.innSalesTeam / localStorage 轮询逻辑已移除。
   ════════════════════════════════════════════════════════════ */

/* ════════════════════════════════════════════════════════════
   联系按钮增强 (v-accuracy)
   1) 邮箱按钮：默认「直接打开邮件客户端」(mailto，预填收件人/主题/正文)。
      仅当按钮带 data-inn-email-mode="copy"（后台「Email 按钮点击=复制邮箱」开关开启）时，
      才改为「复制邮箱地址 + 轻提示」（提示框内仍含「打开邮件客户端」兜底链接）。
      —— 桌面端 mailto 偶尔唤不起客户端 / 被邮件安全扫描器误触时，复制模式更稳；由站长自行选择。
   2) WhatsApp：点击时给预填消息追加来源代号 [#页面slug]，消息到手机即可识别来源。
   做法：事件委托 + 捕获阶段，不改任何 HTML，兼容「业务员名单」对按钮 href 的动态改写。
   ════════════════════════════════════════════════════════════ */
(function () {
  var toastEl, toastTimer;
  function toast(html) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'inn-toast';
      document.body.appendChild(toastEl);
    }
    toastEl.innerHTML = html;
    void toastEl.offsetWidth;            // 强制重绘，触发过渡
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 4500);
  }

  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(txt);
    }
    return new Promise(function (resolve, reject) {     // 旧浏览器兜底
      try {
        var ta = document.createElement('textarea');
        ta.value = txt; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.opacity = '0'; ta.style.pointerEvents = 'none';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); document.body.removeChild(ta);
        resolve();
      } catch (e) { reject(e); }
    });
  }

  function emailFromHref(href) {
    if (!href) return '';
    var m = String(href).replace(/^mailto:/i, '').split('?')[0];
    try { m = decodeURIComponent(m); } catch (e) {}
    return m.trim();
  }

  function pageRef() {                                   // 短、可读的当前页代号
    var seg = (location.pathname || '/').replace(/\/+$/, '').split('/').filter(Boolean);
    var s = seg.length ? seg[seg.length - 1] : 'home';
    s = s.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
    return s || 'home';
  }

  function tagWhatsApp(el) {                             // 给 wa.me 的预填文字打来源代号（不重复追加）
    try {
      var href = el.getAttribute('href') || '';
      if (href.indexOf('wa.me') === -1) return;
      var u = new URL(href, location.href);
      var ref = '[#' + pageRef() + ']';
      var text = u.searchParams.get('text') || '';
      if (text.indexOf(ref) !== -1) return;
      text = (text ? text + '\n\n' : '') + ref;
      u.searchParams.set('text', text);
      el.setAttribute('href', u.toString());
    } catch (e) {}
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    // 邮箱：默认放行 mailto（直接打开邮件客户端）；仅 data-inn-email-mode="copy" 时才「复制 + 提示」
    var em = t.closest('.inn-fab-email, a[href^="mailto:"]');
    if (em) {
      var modeEl = em.closest('[data-inn-email-mode]') || em;
      var mode = (modeEl.getAttribute('data-inn-email-mode') || 'mailto').toLowerCase();
      if (mode !== 'copy') return;   // 默认：不拦截，让浏览器正常唤起邮件客户端

      var addr = emailFromHref(em.getAttribute('href')) || (em.getAttribute('title') || '').trim();
      if (addr) {
        e.preventDefault();
        var mailto = 'mailto:' + addr;
        var msg = '邮箱已复制：<b>' + addr + '</b><br><a href="' + mailto + '">打开邮件客户端 →</a>';
        copyText(addr).then(function () { toast(msg); })
                      .catch(function () { toast('邮箱：<b>' + addr + '</b><br><a href="' + mailto + '">打开邮件客户端 →</a>'); });
      }
      return;
    }

    // WhatsApp：跳转前给预填消息打上来源代号（不拦截，正常打开新页）
    var wa = t.closest('.inn-fab-wa, a[href*="wa.me"]');
    if (wa) { tagWhatsApp(wa); }
  }, true);   // 捕获阶段：确保在原生跳转前改好 href
})();
