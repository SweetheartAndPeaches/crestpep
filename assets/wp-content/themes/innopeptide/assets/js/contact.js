/**
 * Contact Page Scripts — Full AJAX Form Submission
 * @package Innopeptide
 * @since 1.1.0
 */

/* ── Tab Switching ── */
function switchFormTab(n, trigger) {
  document.querySelectorAll('#formTabBar .form-tab').forEach(function(t, i) {
    t.classList.toggle('active', i === n);
  });
  document.querySelectorAll('#formPanels .form-panel').forEach(function(p, i) {
    p.classList.toggle('active', i === n);
  });
  document.querySelectorAll('.entry-card').forEach(function(c) {
    c.classList.remove('selected');
  });
  if (trigger && trigger.classList.contains('entry-card')) trigger.classList.add('selected');
  var tabBar = document.getElementById('formTabBar');
  if (tabBar) {
    tabBar.scrollIntoView({ behavior: 'smooth', block: 'start' });
    var activeTab = tabBar.querySelector('.form-tab.active');
    if (activeTab) {
      var off = activeTab.offsetLeft - (tabBar.clientWidth - activeTab.offsetWidth) / 2;
      tabBar.scrollTo({ left: Math.max(0, off), behavior: 'smooth' });
    }
  }
}

/* ── FAQ Accordion ── */
function toggleFaq(btn) {
  var item = btn.closest('.faq-item');
  var wasOpen = item.classList.contains('open');
  document.querySelectorAll('.faq-item.open').forEach(function(x) { x.classList.remove('open'); });
  if (!wasOpen) item.classList.add('open');
}

/* ── Reveal animations ── */
var obs = new IntersectionObserver(function(entries) {
  entries.forEach(function(e) {
    if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); }
  });
}, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.reveal').forEach(function(el) { obs.observe(el); });


/* ══════════════════════════════════════
   FORM SUBMISSION
   ══════════════════════════════════════ */

/**
 * Submit a contact form panel via AJAX.
 * Called by each form's submit button onclick.
 *
 * @param {HTMLElement} btn - The submit button element
 * @param {string} formType - 'general' | 'quote' | 'distributor' | 'oem'
 */
function submitContactForm(btn, formType) {
  var panel = btn.closest('.form-panel');
  if (!panel) return;

  // Gather all inputs in this panel
  var inputs = panel.querySelectorAll('input, select, textarea');
  var formData = {};
  var firstInvalid = null;

  inputs.forEach(function(input) {
    // Skip honeypot and checkbox
    if (input.name === 'inn_hp_field') return;
    if (input.type === 'checkbox') {
      formData[input.name || 'consent'] = input.checked;
      if (input.required && !input.checked && !firstInvalid) firstInvalid = input;
      return;
    }

    var label = '';
    var labelEl = input.closest('div') ? input.closest('div').querySelector('.inn-label') : null;
    if (labelEl) label = labelEl.textContent.replace('*', '').trim();

    var key = input.name || label.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'field_' + Math.random().toString(36).substr(2, 4);
    formData[key] = input.value.trim();

    if (input.required && !input.value.trim() && !firstInvalid) {
      firstInvalid = input;
    }
  });

  // Validation
  if (firstInvalid) {
    firstInvalid.focus();
    firstInvalid.style.borderColor = '#ba1a1a';
    firstInvalid.addEventListener('focus', function handler() {
      this.style.borderColor = '';
      this.removeEventListener('focus', handler);
    });
    return;
  }

  // Check honeypot
  var hpField = document.getElementById('inn_hp_field');
  if (hpField && hpField.value) {
    _showFormSuccess(panel, btn);
    return;
  }

  // Disable button
  var origText = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Submitting...';

  // Build AJAX data
  var data = new FormData();
  data.append('action', 'inn_submit_quote');
  data.append('nonce', innAjax.nonce);
  data.append('name', formData.full_name || formData.contact_name || '');
  data.append('email', formData.email || formData.email_ || '');
  data.append('phone', formData.whatsapp || formData.whatsapp_ || '');
  data.append('country', formData.country || formData.country_ || '');
  data.append('company', formData.company || formData.company_name || '');
  data.append('product_id', '0');
  data.append('size', formData.specification || '');
  data.append('quantity', formData.quantity || formData.estimated_monthly_volume || '');
  data.append('product',  formData.product || '');   // 手填产品名 → 后端 _inn_inq_product_text / AI 报价上下文

  // Build message from all fields
  var msgParts = ['[' + formType.toUpperCase() + ' INQUIRY via Contact Page]', ''];
  Object.keys(formData).forEach(function(key) {
    if (key === 'consent') return;
    var label = key.replace(/_/g, ' ').replace(/\b\w/g, function(c) { return c.toUpperCase(); });
    msgParts.push(label + ': ' + formData[key]);
  });
  data.append('message', msgParts.join('\n'));

  // Page context for inquiry backend
  data.append('source', 'contact_' + formType);
  data.append('page_url', window.location.href);
  data.append('referrer', document.referrer || '');

  fetch(innAjax.url, { method: 'POST', body: data })
    .then(function(r) { return r.json(); })
    .then(function(res) {
      btn.disabled = false;
      btn.textContent = origText;
      if (res.success) {
        // Attach form_type so the redirect appends ?form= correctly
        if (res.data) res.data.form_type = 'contact';
        _showFormSuccess(panel, btn, res.data);
      } else {
        _showFormError(panel, (res.data && res.data.message) || 'Submission failed. Please try again.');
      }
    })
    .catch(function() {
      btn.disabled = false;
      btn.textContent = origText;
      _showFormError(panel, 'Network error. Please try again.');
    });
}

function _showFormSuccess(panel, btn, data) {
  // v1.9.0: Material Symbols font removed — use inline SVG
  var checkSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 -960 960 960" fill="#16a34a"><path d="m424-312 282-282-56-56-226 226-114-114-56 56 170 170Zm56 232q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Z"/></svg>';
  // Replace form content with success message
  var refText = (data && data.ref) ? '<br><span style="font-size:13px;color:#707978">Reference: ' + data.ref + '</span>' : '';
  panel.innerHTML = '<div style="text-align:center;padding:40px 20px">' +
    '<div style="width:56px;height:56px;background:#eff6ff;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 16px">' + checkSvg + '</div>' +
    '<h3 style="font-size:18px;font-weight:700;color:#235497;margin:0 0 8px">Message Sent!</h3>' +
    '<p style="font-size:14px;color:#707978;margin:0">Our team will get back to you within 24 business hours.' + refText + '</p>' +
    '</div>';

  // Thank You redirect: if the server returned a redirect_url, navigate there
  // after a brief delay so the user sees the confirmation message.
  if (data && data.redirect_url && data.redirect_url !== '') {
    var redirectUrl = data.redirect_url;
    // Append form-type and ref as query params for the Thank You page copy
    var qs = '';
    if (data.form_type) qs += (qs ? '&' : '?') + 'form=' + encodeURIComponent(data.form_type);
    if (data.ref)       qs += (qs ? '&' : '?') + 'ref='  + encodeURIComponent(data.ref);
    setTimeout(function () {
      window.location.href = redirectUrl + qs;
    }, 900);
  }
}

function _showFormError(panel, msg) {
  // v1.9.0: Material Symbols font removed — use inline SVG
  // Show error at top of panel
  var existing = panel.querySelector('.inn-form-error');
  if (existing) existing.remove();
  var div = document.createElement('div');
  div.className = 'inn-form-error';
  div.style.cssText = 'background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:12px 16px;margin-bottom:16px;font-size:13px;color:#991b1b;display:flex;align-items:center;gap:8px';
  div.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 -960 960 960" fill="currentColor" style="flex-shrink:0"><path d="M480-280q17 0 28.5-11.5T520-320q0-17-11.5-28.5T480-360q-17 0-28.5 11.5T440-320q0 17 11.5 28.5T480-280Zm-40-160h80v-240h-80v240Zm40 360q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Z"/></svg><span></span>';
  div.querySelector('span').textContent = msg;
  panel.insertBefore(div, panel.firstChild);
  setTimeout(function() { if (div.parentNode) div.remove(); }, 8000);
}
