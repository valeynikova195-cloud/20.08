(function () {
  "use strict";

  var STORAGE_KEY = "insulin-guide-progress";
  var WELCOME_KEY = "insulin-guide-welcome-seen";

  var state = loadState();

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* ignore */ }
    return { days: {}, checklist: {} };
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    updateProgress();
    updateChecklistResetButton();
  }

  function updateChecklistResetButton() {
    var btn = document.getElementById("reset-checklist");
    if (!btn) return;

    var hasChecked = document.querySelectorAll(".checklist[data-checklist] li.checked").length > 0;
    btn.disabled = !hasChecked;
    btn.title = hasChecked
      ? "Сбросить все отмеченные пункты"
      : "Сначала отметьте хотя бы один пункт";
  }

  function totalItems() {
    var dayCount = document.querySelectorAll(".day[data-day]").length;
    var checklistCount = document.querySelectorAll(".checklist[data-checklist] li").length;
    return dayCount + checklistCount;
  }

  function completedItems() {
    var days = Object.keys(state.days).filter(function (k) { return state.days[k]; }).length;
    var checks = Object.keys(state.checklist).filter(function (k) { return state.checklist[k]; }).length;
    return days + checks;
  }

  function updateProgress() {
    var total = totalItems();
    var done = completedItems();
    var pct = total > 0 ? Math.round((done / total) * 100) : 0;

    document.querySelectorAll(".progress-bar-fill, .progress-mini-fill").forEach(function (el) {
      el.style.width = pct + "%";
    });

    document.querySelectorAll(".progress-percent").forEach(function (el) {
      el.textContent = pct + "%";
    });

    var label = document.getElementById("progress-label");
    if (label) {
      label.textContent = done + " из " + total + " пунктов выполнено";
    }
  }

  /* ── Welcome modal ── */
  function initWelcome() {
    var overlay = document.getElementById("welcome-overlay");
    if (!overlay) return;

    var skipWelcome = localStorage.getItem(WELCOME_KEY) === "1";
    if (skipWelcome) {
      overlay.classList.add("hidden");
      overlay.setAttribute("aria-hidden", "true");
      return;
    }

    overlay.setAttribute("aria-hidden", "false");

    document.getElementById("welcome-start").addEventListener("click", function () {
      closeWelcome(true);
      var start = document.getElementById("start");
      if (start) start.scrollIntoView({ behavior: "smooth" });
    });

    document.getElementById("welcome-close").addEventListener("click", function () {
      closeWelcome(document.getElementById("welcome-dont-show").checked);
    });
  }

  function closeWelcome(dontShow) {
    var overlay = document.getElementById("welcome-overlay");
    overlay.classList.add("hidden");
    overlay.setAttribute("aria-hidden", "true");
    if (dontShow) localStorage.setItem(WELCOME_KEY, "1");
  }

  /* ── Topbar & sidebar ── */
  function initNavigation() {
    var topbar = document.getElementById("topbar");
    var sidebar = document.getElementById("sidebar");
    var overlay = document.getElementById("sidebar-overlay");
    var menuBtn = document.getElementById("menu-btn");
    var navLinks = document.querySelectorAll(".nav-list a");

    window.addEventListener("scroll", function () {
      var show = window.scrollY > 400;
      topbar.classList.toggle("visible", show);
    });

    function toggleSidebar(open) {
      sidebar.classList.toggle("open", open);
      overlay.classList.toggle("visible", open);
      document.body.classList.toggle("nav-open", open);
    }

    menuBtn.addEventListener("click", function () {
      toggleSidebar(!sidebar.classList.contains("open"));
    });

    overlay.addEventListener("click", function () {
      toggleSidebar(false);
    });

    navLinks.forEach(function (link) {
      link.addEventListener("click", function () {
        if (window.innerWidth < 1100) toggleSidebar(false);
      });
    });

    var sections = document.querySelectorAll(".section[id]");
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var id = entry.target.id;
            navLinks.forEach(function (link) {
              link.classList.toggle("active", link.getAttribute("href") === "#" + id);
            });
          }
        });
      },
      { rootMargin: "-30% 0px -60% 0px" }
    );

    sections.forEach(function (section) {
      observer.observe(section);
    });
  }

  /* ── 14-day plan ── */
  function initDays() {
    document.querySelectorAll(".day[data-day]").forEach(function (dayEl) {
      var id = dayEl.dataset.day;
      var checkbox = dayEl.querySelector(".day-checkbox");

      if (state.days[id]) {
        dayEl.classList.add("done");
        if (checkbox) checkbox.checked = true;
      }

      function toggle(checked) {
        state.days[id] = checked;
        dayEl.classList.toggle("done", checked);
        if (checkbox) checkbox.checked = checked;
        saveState();
      }

      if (checkbox) {
        checkbox.addEventListener("change", function () {
          toggle(checkbox.checked);
        });
      }

      dayEl.addEventListener("click", function (e) {
        if (e.target === checkbox) return;
        toggle(!state.days[id]);
      });
    });
  }

  /* ── Checklist ── */
  function initChecklist() {
    document.querySelectorAll(".checklist[data-checklist] li").forEach(function (item, index) {
      var id = "c" + index;
      item.dataset.id = id;

      if (state.checklist[id]) {
        item.classList.add("checked");
      }

      item.addEventListener("click", function () {
        var checked = !item.classList.contains("checked");
        item.classList.toggle("checked", checked);
        state.checklist[id] = checked;
        saveState();
      });
    });
  }

  /* ── Reset & print ── */
  function initActions() {
    document.getElementById("reset-progress").addEventListener("click", function () {
      if (!confirm("Сбросить весь прогресс? Это действие нельзя отменить.")) return;
      state = { days: {}, checklist: {} };
      document.querySelectorAll(".day.done").forEach(function (el) {
        el.classList.remove("done");
        var cb = el.querySelector(".day-checkbox");
        if (cb) cb.checked = false;
      });
      document.querySelectorAll(".checklist li.checked").forEach(function (el) {
        el.classList.remove("checked");
      });
      saveState();
    });

    document.getElementById("print-btn").addEventListener("click", function () {
      window.print();
    });

    document.getElementById("print-checklist").addEventListener("click", function () {
      var previousTitle = document.title;
      document.body.classList.add("print-checklist");
      document.title = "Ежедневный чек-лист";

      function restore() {
        document.body.classList.remove("print-checklist");
        document.title = previousTitle;
        window.removeEventListener("afterprint", restore);
      }

      window.addEventListener("afterprint", restore);
      window.print();
    });

    document.getElementById("reset-checklist").addEventListener("click", function () {
      document.querySelectorAll(".checklist[data-checklist] li.checked").forEach(function (el) {
        el.classList.remove("checked");
        state.checklist[el.dataset.id] = false;
      });
      saveState();
    });

    var backToTop = document.getElementById("back-to-top");
    window.addEventListener("scroll", function () {
      backToTop.classList.toggle("visible", window.scrollY > 600);
    });
    backToTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  /* ── Init ── */
  document.addEventListener("DOMContentLoaded", function () {
    initWelcome();
    initNavigation();
    initDays();
    initChecklist();
    initActions();
    updateProgress();
    updateChecklistResetButton();
  });
})();
