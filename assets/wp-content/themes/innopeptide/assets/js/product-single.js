/**
 * Product Detail Page Scripts
 * @package Innopeptide
 * @since 1.1.0
 */

/* ── Image Gallery ── */
function switchImage(btn, src) {
  document.querySelectorAll('.thumb-btn').forEach(function(b) { b.classList.remove('active'); });
  btn.classList.add('active');
  var img = document.getElementById('mainImage');
  img.style.opacity = '0.4';
  setTimeout(function() { img.src = src; img.style.opacity = '1'; }, 150);
}

/* ── Size Selector ── */
function selectSize(btn) {
  document.querySelectorAll('.size-opt').forEach(function(b) { b.classList.remove('selected'); });
  btn.classList.add('selected');
}

/* ── Tab Switching ── */
function switchTab(id, el) {
  document.querySelectorAll('.tab-btn').forEach(function(b) { b.classList.remove('active'); });
  document.querySelectorAll('.tab-panel').forEach(function(p) { p.classList.remove('active'); });
  if (el) el.classList.add('active');
  var panel = document.getElementById('tab-' + id);
  if (panel) panel.classList.add('active');
}

/* ── Reconstitution Calculator ── */
function updateCalc() {
  var vialEl = document.getElementById('rangeVial');
  var waterEl = document.getElementById('rangeWater');
  var doseEl = document.getElementById('rangeDose');
  if (!vialEl || !waterEl || !doseEl) return;

  var vial = parseFloat(vialEl.value);
  var water = parseFloat(waterEl.value);
  var dose = parseFloat(doseEl.value);

  document.getElementById('calcVial').textContent = vial + ' mg';
  document.getElementById('calcWater').textContent = water.toFixed(1) + ' ml';
  document.getElementById('calcDose').textContent = dose + ' mcg';

  var concMg = vial / water;
  var concMcg = concMg * 1000;
  var volumeMl = dose / concMcg;
  var units = volumeMl * 100;
  var doses = Math.floor((vial * 1000) / dose);

  document.getElementById('calcResult').textContent = units.toFixed(1);
  document.getElementById('calcConc').textContent = concMg.toFixed(1) + ' mg/ml';
  document.getElementById('calcDoses').textContent = doses;

  document.querySelectorAll('.calc-range').forEach(function(r) {
    var pct = ((r.value - r.min) / (r.max - r.min)) * 100;
    r.style.setProperty('--pct', pct + '%');
  });
}
if (document.getElementById('rangeVial')) updateCalc();

/* ── Sticky Bar (mobile) — REMOVED in v2.0.4.
   The unified site-wide Contact Bar (Email + WhatsApp) in the footer now
   handles mobile contact CTAs, so the product-page-specific sticky bar and
   its scroll listener are no longer needed. ── */


/* ══════════════════════════════════════
   QUOTE MODAL — Full AJAX Submission
   ══════════════════════════════════════ */

function openQuoteModal() {
  var selectedSize = document.querySelector('.size-opt.selected');
  var sizeText = selectedSize ? selectedSize.textContent.trim() : '5 mg';

  var metaEl = document.getElementById('quoteProductMeta');
  if (metaEl) {
    var purityEl = document.querySelector('[data-product-purity]');
    var purity = purityEl ? purityEl.getAttribute('data-product-purity') : '';
    metaEl.textContent = sizeText + (purity ? ' · ' + purity + '% Purity' : '');
  }

  var sizeSelect = document.getElementById('qSize');
  if (sizeSelect) {
    var sizeVal = sizeText.replace(/\s/g, '').toLowerCase();
    for (var i = 0; i < sizeSelect.options.length; i++) {
      if (sizeSelect.options[i].value === sizeVal) { sizeSelect.selectedIndex = i; break; }
    }
  }

  // Reset to form view
  _el('quoteFormWrap', function(e) { e.style.display = ''; });
  _el('quoteSuccess', function(e) { e.classList.remove('show'); });
  _el('quoteProductCard', function(e) { e.style.display = ''; });
  _el('quoteError', function(e) { e.style.display = 'none'; });
  var hdr = document.querySelector('.quote-header');
  if (hdr) hdr.style.display = '';

  document.getElementById('quoteModal').classList.add('open');
  document.body.style.overflow = 'hidden';
  setTimeout(function() { _el('qName', function(e) { e.focus(); }); }, 350);
}

function closeQuoteModal() {
  document.getElementById('quoteModal').classList.remove('open');
  document.body.style.overflow = '';
}

function submitQuote() {
  var name     = _val('qName');
  var email    = _val('qEmail');
  var phone    = _val('qPhone');
  var country  = _val('qCountry');
  var company  = _val('qCompany');
  var size     = _val('qSize');
  var quantity = _val('qQuantity');
  var message  = _val('qMessage');
  var productId   = _val('qProductId') || '0';
  var productSlug = _val('qProductSlug') || '';
  var productName = _val('qProductName') || '';
  var honeypot = _val('inn_hp_field');

  // Validation
  if (!name) { _focusErr('qName'); return; }
  if (!email || !email.includes('@') || !email.includes('.')) { _focusErr('qEmail'); return; }
  if (!country) { _focusErr('qCountry'); return; }

  var submitBtn = document.getElementById('quoteSubmitBtn');
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Submitting...'; }
  _el('quoteError', function(e) { e.style.display = 'none'; });

  var data = new FormData();
  data.append('action', 'inn_submit_quote');
  data.append('nonce', innAjax.nonce);
  data.append('name', name);
  data.append('email', email);
  data.append('phone', phone);
  data.append('country', country);
  data.append('company', company);
  data.append('product_id', productId);
  // v2.9.2: also send slug + name so the backend can recover the product even if id is 0
  data.append('product_slug', productSlug);
  if (productName) data.append('product', productName);
  data.append('size', size);
  data.append('quantity', quantity);
  data.append('message', message);
  data.append('inn_hp_field', honeypot);

  // Page context for inquiry backend
  data.append('source', 'product_page');
  data.append('page_url', window.location.href);
  data.append('referrer', document.referrer || '');

  fetch(innAjax.url, { method: 'POST', body: data })
    .then(function(r) { return r.json(); })
    .then(function(res) {
      _resetBtn(submitBtn);
      if (res.success) {
        _el('quoteFormWrap', function(e) { e.style.display = 'none'; });
        _el('quoteProductCard', function(e) { e.style.display = 'none'; });
        var hdr = document.querySelector('.quote-header');
        if (hdr) hdr.style.display = 'none';

        _el('successProductName', function(e) {
          var pn = document.getElementById('quoteProductName');
          e.textContent = pn ? pn.textContent : '';
        });
        _el('successRefNumber', function(e) {
          if (res.data && res.data.ref) { e.textContent = 'Reference: ' + res.data.ref; e.style.display = ''; }
        });
        _el('quoteSuccess', function(e) { e.classList.add('show'); });

        // Clear form
        ['qName','qEmail','qPhone','qCompany','qMessage'].forEach(function(id) {
          _el(id, function(e) { e.value = ''; });
        });

        // Analytics
        if (typeof dataLayer !== 'undefined') dataLayer.push({ event: 'quote_submitted', product: productId, country: country });
        if (typeof fbq === 'function') fbq('track', 'Lead', { content_name: productId });

        // Thank You redirect (if enabled in Form Settings)
        if (res.data && res.data.redirect_url && res.data.redirect_url !== '') {
          var tyUrl = res.data.redirect_url;
          var qs = '?form=product_inquiry';
          if (res.data.ref) qs += '&ref=' + encodeURIComponent(res.data.ref);
          setTimeout(function () { window.location.href = tyUrl + qs; }, 900);
        }
      } else {
        _showError((res.data && res.data.message) || 'Submission failed. Please try again.');
      }
    })
    .catch(function() {
      _resetBtn(submitBtn);
      _showError('Network error. Please check your connection and try again.');
    });
}

/* ── Helpers ── */
function _el(id, fn) { var e = document.getElementById(id); if (e && fn) fn(e); return e; }
function _val(id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; }
function _focusErr(id) { _el(id, function(e) { e.focus(); e.style.borderColor = '#ba1a1a'; }); }
function _resetBtn(btn) { if (btn) { btn.disabled = false; btn.textContent = 'Submit Request'; } }
function _showError(msg) { _el('quoteError', function(e) { e.textContent = msg; e.style.display = 'block'; }); }

// Reset border on focus
document.querySelectorAll('.quote-form input, .quote-form select, .quote-form textarea').forEach(function(el) {
  el.addEventListener('focus', function() { this.style.borderColor = ''; });
});

// Escape to close
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape' && document.getElementById('quoteModal').classList.contains('open')) closeQuoteModal();
});
