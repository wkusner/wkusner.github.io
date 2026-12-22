// Site header: the Menu button on phones, and the drop-downs.
// Header drop-downs (Projects, Teaching): button toggles the list; Escape closes and returns focus
// to the button; arrows move between links; clicking or tabbing away closes it.
// Without this script the CSS still opens the list on hover and focus.
(function () {
  Array.prototype.forEach.call(document.querySelectorAll('[data-projects-menu], [data-nav-menu]'), init);

  // Phones: the Menu button shows and hides the whole nav (the button is hidden without script).
  var header = document.querySelector('[data-site-header]');
  if (header) {
    var menu = header.querySelector('.menu-button');
    var setMenu = function (open) {
      menu.setAttribute('aria-expanded', open ? 'true' : 'false');
      header.classList.toggle('open', open);
    };
    menu.hidden = false;
    header.classList.add('js');
    menu.addEventListener('click', function () { setMenu(!header.classList.contains('open')); });
    header.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !e.defaultPrevented && header.classList.contains('open')) { setMenu(false); menu.focus(); }
    });
    // a link to a place on the same page (Papers, on the home page) does not reload: close the menu
    header.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  }

  function init(root) {
    var button = root.querySelector('button');
    var links = Array.prototype.slice.call(root.querySelectorAll('a'));
    root.classList.add('js');

    function setOpen(open, focusButton) {
      button.setAttribute('aria-expanded', open ? 'true' : 'false');
      root.classList.toggle('open', open);
      if (!open && focusButton) button.focus();
    }
    function isOpen() { return root.classList.contains('open'); }

    button.addEventListener('click', function () { setOpen(!isOpen()); });
    button.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); setOpen(true); links[0].focus(); }
    });
    root.addEventListener('keydown', function (e) {
      var i = links.indexOf(document.activeElement);
      if (e.key === 'Escape' && isOpen()) { e.preventDefault(); setOpen(false, true); }
      else if (e.key === 'ArrowDown' && i >= 0) { e.preventDefault(); links[(i + 1) % links.length].focus(); }
      else if (e.key === 'ArrowUp' && i >= 0) { e.preventDefault(); (i === 0 ? button : links[i - 1]).focus(); }
      else if (e.key === 'Home' && i >= 0) { e.preventDefault(); links[0].focus(); }
      else if (e.key === 'End' && i >= 0) { e.preventDefault(); links[links.length - 1].focus(); }
    });
    root.addEventListener('focusout', function (e) {
      if (isOpen() && !root.contains(e.relatedTarget)) setOpen(false);
    });
    document.addEventListener('click', function (e) {
      if (isOpen() && !root.contains(e.target)) setOpen(false);
    });
  }
})();
