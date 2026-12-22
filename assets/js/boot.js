// Runs before paint: marks JavaScript as available and honours a saved language on the first page of a visit.
document.documentElement.classList.add('js');
try {
  var L = document.documentElement.lang, S = localStorage.getItem('av-lang');
  if (S && S !== L && (!document.referrer || new URL(document.referrer).origin !== location.origin)) {
    document.addEventListener('DOMContentLoaded', function () { var a = document.querySelector('a[data-lang="' + S + '"]'); if (a) location.replace(a.href + location.search + location.hash); });
  }
} catch (e) {}
