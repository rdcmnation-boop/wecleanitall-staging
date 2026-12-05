// Commercial homepage behaviour: phone menu and the site-assessment form.
// The form is not connected to a database yet: the public intake function is a new Contract Center module and stays
// off until it passes the security retest. Until then the form opens the visitor's email app with the details filled in.
(function () {
  var es = document.documentElement.lang === "es";
  var TO = "wecleanitallfl@gmail.com";

  // ── phone menu ──
  var btn = document.querySelector(".menu-btn"), panel = document.getElementById("menu");
  if (btn && panel) {
    var setOpen = function (open) {
      panel.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.setAttribute("aria-label", open ? (es ? "Cerrar menú" : "Close menu") : (es ? "Abrir menú" : "Open menu"));
    };
    btn.addEventListener("click", function () { setOpen(!panel.classList.contains("open")); });
    panel.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && panel.classList.contains("open")) { setOpen(false); btn.focus(); } });
  }

  // ── site-assessment form ──
  var form = document.getElementById("assess-form");
  if (!form) return;
  var msg = form.querySelector(".form-msg");
  var started = Date.now();
  var T = es ? {
    need: "Completa los campos marcados.", contact: "Escribe un correo o un teléfono para responderte.", email: "Revisa el correo.",
    phone: "Revisa el teléfono (10 dígitos).", ok: "Abrimos tu app de correo con los datos. Envía el mensaje para completar la solicitud. Si no se abrió, copia tu solicitud abajo. ¿Prefieres llamar? (954) 320-9303.",
    subject: "Solicitud de evaluación del sitio: ", intro: "Solicitud desde la web (evaluación del sitio)",
    to: "Para: ", subj: "Asunto: ",
    copied: "Copiada. Pégala en un correo a wecleanitallfl@gmail.com y envíalo: todavía no se ha enviado.",
    manual: "No pudimos copiar automáticamente. El texto está seleccionado: cópialo y envíalo a wecleanitallfl@gmail.com."
  } : {
    need: "Please fill in the highlighted fields.", contact: "Add an email or a phone number so we can reply.", email: "Please check the email address.",
    phone: "Please check the phone number (10 digits).", ok: "Your email app is opening with the details filled in. Send the message to complete your request. If it didn't open, copy your inquiry below. Prefer to call? (954) 320-9303.",
    subject: "Site assessment request: ", intro: "Website request (site assessment)",
    to: "To: ", subj: "Subject: ",
    copied: "Copied. Paste it into an email to wecleanitallfl@gmail.com and send it: it has not been sent yet.",
    manual: "We couldn't copy automatically. The text is selected: copy it and send it to wecleanitallfl@gmail.com."
  };
  var say = function (text, kind) { msg.textContent = text; msg.className = "form-msg" + (kind ? " " + kind : ""); };
  var mark = function (el, bad) { if (bad) el.setAttribute("aria-invalid", "true"); else el.removeAttribute("aria-invalid"); };

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (form.website.value) return;                       // honeypot: bots fill hidden fields
    if (Date.now() - started < 2500) return;              // filled faster than a person can
    var f = form.elements, bad = [];
    ["business", "name", "address"].forEach(function (k) { var v = f[k].value.trim(); mark(f[k], !v); if (!v) bad.push(f[k]); });
    var email = f.email.value.trim(), phone = f.phone.value.replace(/\D/g, "");
    mark(f.email, false); mark(f.phone, false);
    if (bad.length) { say(T.need, "bad"); bad[0].focus(); return; }
    if (!email && !phone) { mark(f.email, true); mark(f.phone, true); say(T.contact, "bad"); f.email.focus(); return; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { mark(f.email, true); say(T.email, "bad"); f.email.focus(); return; }
    if (phone && !(phone.length === 10 || (phone.length === 11 && phone[0] === "1"))) { mark(f.phone, true); say(T.phone, "bad"); f.phone.focus(); return; }

    var line = function (k) { var el = f[k], v = el.value.trim(); return v ? el.getAttribute("data-label") + ": " + v : ""; };
    var body = [T.intro, ""].concat(["business", "name", "email", "phone", "address", "city", "facility", "area", "floor", "nights"].map(line).filter(Boolean)).join("\n");
    var subject = T.subject + f.business.value.trim() + " (" + f.city.value + ")";
    var href = "mailto:" + TO + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    // Always show the filled-in inquiry with a copy button: a browser cannot tell whether the email app opened or the
    // message was sent. Nothing is stored or transmitted; the text stays on the visitor's screen.
    if (copyBox) {
      copyText.value = T.to + TO + "\n" + T.subj + subject + "\n\n" + body;
      copyMsg.textContent = "";
      copyBox.hidden = false;
    }
    say(T.ok, "ok");
    window.location.href = href;
  });

  // ── copy-inquiry fallback ──
  var copyBox = document.getElementById("assess-copy");
  var copyText = document.getElementById("assess-copy-text");
  var copyBtn = document.getElementById("assess-copy-btn");
  var copyMsg = copyBox ? copyBox.querySelector(".form-copy-msg") : null;
  if (copyBox && copyText && copyBtn && copyMsg) {
    var copied = function () { copyMsg.textContent = T.copied; };
    var manual = function () { copyText.focus(); copyText.select(); copyMsg.textContent = T.manual; };
    copyBtn.addEventListener("click", function () {
      var text = copyText.value;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(copied, function () {
          copyText.select();
          try { if (document.execCommand("copy")) return copied(); } catch (err) {}
          manual();
        });
      } else {
        copyText.select();
        try { if (document.execCommand("copy")) return copied(); } catch (err) {}
        manual();
      }
    });
  } else {
    copyBox = null;
  }
})();
