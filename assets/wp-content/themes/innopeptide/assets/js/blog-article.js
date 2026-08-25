/**
 * Blog Article — Reading progress bar
 * @package Innopeptide
 */
window.addEventListener('scroll', function() {
  var h = document.documentElement.scrollHeight - window.innerHeight;
  var el = document.getElementById('progress');
  if (el) el.style.width = Math.min(100, scrollY / h * 100) + '%';
}, { passive: true });
