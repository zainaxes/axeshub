(function () {
  function showFormState(form, ok) {
    var wrapper = form.closest(".w-form");
    if (!wrapper) return;
    var doneEl = wrapper.querySelector(".w-form-done");
    var failEl = wrapper.querySelector(".w-form-fail");
    if (ok) {
      form.style.display = "none";
      if (doneEl) doneEl.style.display = "block";
      if (failEl) failEl.style.display = "none";
    } else {
      if (failEl) failEl.style.display = "block";
      if (doneEl) doneEl.style.display = "none";
    }
  }

  document.addEventListener(
    "submit",
    function (e) {
      var form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      if (!form.closest(".w-form")) return;

      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === "function") {
        e.stopImmediatePropagation();
      }

      var submitBtn = form.querySelector('[type="submit"]');
      var originalVal = submitBtn ? submitBtn.value : "";
      if (submitBtn) {
        submitBtn.disabled = true;
        if (submitBtn.dataset.wait) submitBtn.value = submitBtn.dataset.wait;
      }

      var isContact =
        form.id === "email-form-2" ||
        form.id === "email-form-3" ||
        !!form.querySelector("textarea");

      var payload = {};
      var endpoint = "/api/marketing/newsletter";

      if (isContact) {
        endpoint = "/api/marketing/contact";
        var inputs = Array.prototype.slice.call(
          form.querySelectorAll('input:not([type="checkbox"]):not([type="submit"]), textarea')
        );
        var emailInput = inputs.find(function (el) {
          var ph = (el.getAttribute("placeholder") || "").toLowerCase();
          return el.type === "email" || ph.indexOf("@") !== -1 || ph.indexOf("email") !== -1;
        });
        var nameInput = inputs.find(function (el) {
          return el !== emailInput && el.tagName !== "TEXTAREA";
        });
        var msgInput = form.querySelector("textarea");

        var interests = [];
        var checks = form.querySelectorAll('input[type="checkbox"]:checked');
        for (var i = 0; i < checks.length; i++) {
          var lbl = checks[i].closest("label");
          var txt = lbl ? lbl.textContent.trim() : checks[i].value;
          if (txt) interests.push(txt);
        }

        payload = {
          name: nameInput ? nameInput.value.trim() : "",
          email: emailInput ? emailInput.value.trim() : "",
          message: msgInput ? msgInput.value.trim() : "",
          interests: interests,
          source: window.location.pathname,
        };
      } else {
        var em = form.querySelector('input[type="email"], input[name="Email"]');
        payload = {
          email: em ? em.value.trim() : "",
          source: window.location.pathname,
        };
      }

      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
        .then(function (res) {
          if (!res.ok) throw new Error("Request failed");
          showFormState(form, true);
        })
        .catch(function () {
          showFormState(form, false);
        })
        .finally(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            if (originalVal) submitBtn.value = originalVal;
          }
        });
    },
    true
  );

  // Also ensure any live PKT clock slots show live Pakistan Standard Time cleanly
  function updateClocks() {
    var now = new Date();
    var pktStr = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Karachi",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
    var utcStr = new Intl.DateTimeFormat("en-GB", {
      timeZone: "UTC",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
    document.querySelectorAll("[data-axeshub-clock='pkt']").forEach(function (el) {
      el.textContent = "PKT " + pktStr;
    });
    document.querySelectorAll("[data-axeshub-clock='utc']").forEach(function (el) {
      el.textContent = "UTC " + utcStr;
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", updateClocks);
  } else {
    updateClocks();
  }
  setInterval(updateClocks, 30000);
})();
