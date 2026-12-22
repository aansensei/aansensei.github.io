/* Resume viewer: loading, zoom, section jumps, copy, print, and messages when a file is missing. */
(function () {
  "use strict";

  var body = document.body;
  var $ = function (id) { return document.getElementById(id); };
  var page = $("rvPage"), stage = $("rvStage"), wrap = $("rvWrap"), sheet = $("rvSheet");
  var broken = $("rvBroken"), notice = $("rvNotice"), toast = $("rvToast"), level = $("rvLevel"), jump = $("rvJump");
  var fileLinks = [].slice.call(document.querySelectorAll("[data-rv-file]"));
  var pdf = body.getAttribute("data-pdf");
  var STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3];
  var zoom = 1, started = Date.now(), settled = false, toastTimer, slowTimer;

  function say(text) {
    clearTimeout(toastTimer);
    toast.textContent = text;
    toast.classList.add("is-shown");
    toastTimer = setTimeout(function () { toast.classList.remove("is-shown"); }, 2000);
  }

  /* The loader stays for at least 700 ms so it never flashes. */
  function settle(ok) {
    if (settled) return;
    settled = true;
    clearTimeout(slowTimer);
    setTimeout(function () {
      body.classList.remove("is-loading");
      wrap.hidden = !ok;
      broken.hidden = ok;
      if (ok) {
        body.classList.add("is-ready");
      } else {
        body.classList.add("is-broken");
        if (navigator.onLine === false) {
          $("rvBrokenTitle").textContent = "You are offline";
          $("rvBrokenText").textContent = "The resume needs a connection to load. Reconnect and try again.";
        }
        notice.hidden = true;
        $("rvRetry").focus();
      }
    }, Math.max(0, 700 - (Date.now() - started)));
  }

  /* When the PDF itself is gone, its buttons turn off and a message says how to get a copy. */
  function checkFile() {
    if (!window.fetch) return;
    fetch(pdf, { method: "HEAD", cache: "no-store" }).then(function (res) {
      if (res.status !== 404 && res.status !== 410) return;
      fileLinks.forEach(function (a) {
        a.removeAttribute("href");
        a.setAttribute("aria-disabled", "true");
      });
      if (!broken.hidden) return;
      notice.innerHTML = 'The PDF file is missing right now, so downloading is off. Email me at <a href="mailto:cnguyen49@wisc.edu">cnguyen49@wisc.edu</a> for a copy.';
      notice.hidden = false;
    }, function () {});
  }

  /* Zooming keeps the point at the middle of the view in place. */
  function setZoom(next) {
    var box = sheet.getBoundingClientRect(), view = stage.getBoundingClientRect();
    var fx = (view.left + view.width / 2 - box.left) / box.width;
    var fy = (view.top + view.height / 2 - box.top) / box.height;
    zoom = next;
    wrap.style.width = zoom === 1 ? "" : "calc(min(100%, 880px) * " + zoom + ")";
    level.textContent = Math.round(zoom * 100) + "%";
    box = sheet.getBoundingClientRect();
    stage.scrollLeft += box.left + fx * box.width - (view.left + view.width / 2);
    stage.scrollTop += box.top + fy * box.height - (view.top + view.height / 2);
  }

  function step(dir) {
    if (dir === 0) return setZoom(1);
    var i = STEPS.indexOf(zoom) + dir;
    if (i >= 0 && i < STEPS.length) setZoom(STEPS[i]);
  }

  [].forEach.call(document.querySelectorAll("[data-rv-zoom]"), function (b) {
    b.addEventListener("click", function () { step(+b.getAttribute("data-rv-zoom")); });
  });

  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "+" || e.key === "=") step(1);
    else if (e.key === "-") step(-1);
    else if (e.key === "0") step(0);
  });

  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function scrollTo(top) { stage.scrollTo({ top: top, behavior: calm ? "auto" : "smooth" }); }

  var marks = [].slice.call(document.querySelectorAll(".rv-mark"));
  var tabs = marks.map(function (mark) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = mark.getAttribute("data-label");
    b.addEventListener("click", function () {
      scrollTo(stage.scrollTop + mark.getBoundingClientRect().top - stage.getBoundingClientRect().top - 24);
      mark.classList.remove("is-lit");
      void mark.offsetWidth;
      mark.classList.add("is-lit");
    });
    jump.appendChild(b);
    return b;
  });

  $("rvThumb").addEventListener("click", function () { scrollTo(0); });
  $("rvPrint").addEventListener("click", function () { window.print(); });
  $("rvRetry").addEventListener("click", function () { location.reload(); });

  $("rvCopy").addEventListener("click", function () {
    var url = location.origin + location.pathname;
    if (!navigator.clipboard) return say("Copy the address from the address bar");
    navigator.clipboard.writeText(url).then(
      function () { say("Link copied"); },
      function () { say("Copy the address from the address bar"); }
    );
  });

  if (page.complete) {
    settle(page.naturalWidth > 0);
  } else {
    page.addEventListener("load", function () { settle(true); });
    page.addEventListener("error", function () { settle(false); });
    slowTimer = setTimeout(function () { settle(false); }, 15000);
  }
  checkFile();
})();
