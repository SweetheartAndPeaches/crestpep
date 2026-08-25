/**
 * blog page scripts
 * @package Innopeptide
 */

var currentCat = 'all';
function setCategory(cat, btn) {
  currentCat = cat;
  document.querySelectorAll('.cat-chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  filterArticles();
}
function filterArticles() {
  var q = (document.getElementById('blogSearch').value || '').toLowerCase();
  var cards = document.querySelectorAll('.blog-card');
  var visible = 0;
  cards.forEach(function(card) {
    var catMatch = currentCat === 'all' || card.dataset.cat === currentCat;
    var searchMatch = !q || (card.dataset.title || '').includes(q) || card.textContent.toLowerCase().includes(q);
    var show = catMatch && searchMatch;
    card.style.display = show ? '' : 'none';
    if (show) visible++;
  });
  document.getElementById('emptySearch').classList.toggle('hidden', visible > 0);
  document.getElementById('blogPagination').classList.toggle('hidden', visible === 0);
}
// Scroll reveal
var obs = new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('visible');obs.unobserve(e.target)}})},{threshold:.06,rootMargin:'0px 0px -30px 0px'});
document.querySelectorAll('.reveal').forEach(function(el){obs.observe(el)});

