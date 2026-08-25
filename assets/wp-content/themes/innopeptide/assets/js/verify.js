/**
 * Verify page scripts
 * Tabs: 0=Email, 1=WhatsApp
 * @package Innopeptide
 */
function switchVTab(n) {
    document.querySelectorAll('#vTabBar .v-tab').forEach(function(t,i){ t.classList.toggle('active', i===n); });
    document.querySelectorAll('#vPanels .v-panel').forEach(function(p,i){ p.classList.toggle('active', i===n); });
}

function doVerify() {
    var btn = document.getElementById('verifyBtn');
    var txt = document.getElementById('verifyBtnText');
    var tabs = document.querySelectorAll('#vTabBar .v-tab'), tabIdx = 0;
    tabs.forEach(function(t,i){ if (t.classList.contains('active')) tabIdx = i; });

    var typeMap  = ['email','whatsapp'];
    var inputMap = ['inputEmail','inputWa'];
    var type  = typeMap[tabIdx];
    var input = document.getElementById(inputMap[tabIdx]);
    var value = input ? input.value.trim() : '';

    if (!value) { if (input) { input.style.borderColor='#ba1a1a'; input.focus(); } return; }
    input.style.borderColor = '';

    btn.disabled = true; btn.classList.add('scanning'); txt.textContent = 'Verifying…';
    var sl = document.createElement('div'); sl.className = 'scan-line'; btn.appendChild(sl);

    var data = new FormData();
    data.append('action', 'inn_verify_employee');
    data.append('nonce',  innAjax.nonce);
    data.append('type',   type);
    data.append('value',  value);

    fetch(innAjax.url, { method: 'POST', body: data })
        .then(function(r){ return r.json(); })
        .then(function(res) {
            btn.classList.remove('scanning');
            if (sl.parentNode) sl.remove();
            btn.disabled = false;
            txt.textContent = 'Verify Identity';

            var area = document.getElementById('resultsArea');
            area.style.display = 'block';
            var sv  = document.getElementById('stateVerified');
            var snf = document.getElementById('stateNotFound');
            var sin = document.getElementById('stateInactive');
            sv.style.display = 'none'; snf.style.display = 'none';
            if (sin) sin.style.display = 'none';

            if (res.success && res.data.status === 'verified') {
                sv.style.display = 'block';
                var d = res.data;

                // Name & title
                var n = document.getElementById('vName');
                var t = document.getElementById('vTitle');
                if (n) n.textContent = d.name  || '';
                if (t) t.textContent = d.title || '';

                // Photo
                var img         = document.getElementById('vPhoto');
                var placeholder = document.getElementById('vPhotoPlaceholder');
                if (img && d.photo) {
                    img.src = d.photo;
                    img.style.display = 'block';
                    if (placeholder) placeholder.style.display = 'none';
                } else if (img) {
                    img.style.display = 'none';
                    if (placeholder) placeholder.style.display = '';
                }
            } else if (res.data && res.data.status === 'inactive' && sin) {
                // v1.9.0: former employee — distinct amber state, not "Potential Fraud"
                sin.style.display = 'block';
                var inName = document.getElementById('inName');
                var inMsg  = document.getElementById('inMessage');
                if (inName) inName.textContent = res.data.name || '';
                if (inMsg && res.data.message) inMsg.textContent = res.data.message;
            } else {
                snf.style.display = 'block';
                var msg = document.getElementById('nfMessage');
                if (msg) msg.textContent = (res.data && res.data.message) || 'No employee found.';
            }

            document.getElementById('newVerifyBtn').style.display = 'block';
            area.scrollIntoView({ behavior: 'smooth', block: 'start' });
        })
        .catch(function() {
            btn.classList.remove('scanning');
            if (sl.parentNode) sl.remove();
            btn.disabled = false;
            txt.textContent = 'Verify Identity';
            alert('Network error. Please try again.');
        });
}

function resetVerify() {
    document.getElementById('resultsArea').style.display = 'none';
    document.getElementById('newVerifyBtn').style.display = 'none';
    ['inputEmail','inputWa'].forEach(function(id){
        var el = document.getElementById(id);
        if (el) el.value = '';
    });
    // Reset photo
    var img = document.getElementById('vPhoto');
    var ph  = document.getElementById('vPhotoPlaceholder');
    if (img) img.style.display = 'none';
    if (ph)  ph.style.display = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Reveal animations
var obs = new IntersectionObserver(function(es) {
    es.forEach(function(e) {
        if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); }
    });
}, { threshold: .08, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.reveal').forEach(function(el){ obs.observe(el); });
