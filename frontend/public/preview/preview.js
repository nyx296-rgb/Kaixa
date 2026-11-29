// Navegação do preview: três telas via hash + abas do visualizador de anexo.
(function () {
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".chrome-tab"));
  var screens = Array.prototype.slice.call(document.querySelectorAll(".screen"));

  function show(name) {
    if (!screens.some(function (s) { return s.id === "screen-" + name; })) name = "app";
    screens.forEach(function (s) {
      s.classList.toggle("is-active", s.id === "screen-" + name);
    });
    tabs.forEach(function (t) {
      t.setAttribute("aria-selected", String(t.dataset.screen === name));
    });
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () {
      var name = tab.dataset.screen;
      if (location.hash !== "#" + name) location.hash = name;
      show(name);
    });
    tab.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      var next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      next.click();
    });
  });

  window.addEventListener("hashchange", function () {
    show(location.hash.replace("#", ""));
  });

  show(location.hash.replace("#", "") || "app");

  // Superfície de preview: planilha / texto / metadados
  var previewTabs = Array.prototype.slice.call(document.querySelectorAll("[data-preview-tab]"));
  var modes = Array.prototype.slice.call(document.querySelectorAll("[data-preview-mode]"));

  previewTabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      previewTabs.forEach(function (t) {
        t.setAttribute("aria-selected", String(t === tab));
      });
      modes.forEach(function (m) {
        m.hidden = m.dataset.previewMode !== tab.dataset.previewTab;
      });
    });
  });
})();
