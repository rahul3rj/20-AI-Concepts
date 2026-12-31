/* =========================================================================
 * Shared guide unlock-gate & 24-hour access window engine.
 * Each guide page defines `window.GUIDE_CONFIG` before loading this script.
 * ========================================================================= */
(function () {
  const DEFAULTS = {
    displayName: "Rahul Jha",
    brandSubtitle: "FULL-STACK & UI/UX DEVELOPER",
    handle: "@rahul_3rj",
    profileUrl: "https://x.com/rahul_3rj",
    avatarPath: "../assets/avatar.jpg",
    expectedPostUrl: "",
    pdfPath: "",
    pdfFilename: "guide.pdf",
    storageKey: "guide_download_gate_v1",
    accessKey: "guide_visitor_access_v1",
    followWaitSeconds: 3,
    challengeHours: 24,
    strictHandleMatch: true,
    kickerStep1: "FREE ACCESS",
    kickerStep2: "ONE LAST STEP",
    kickerStep3: "ACCESS GRANTED",
  };

  const CONFIG = Object.assign({}, DEFAULTS, window.GUIDE_CONFIG || {});
  const STORAGE_KEY = CONFIG.storageKey;
  const ACCESS_KEY = CONFIG.accessKey;

  const el = {
    cdHours: document.getElementById("cdHours"),
    cdMinutes: document.getElementById("cdMinutes"),
    cdSeconds: document.getElementById("cdSeconds"),
    cdStartedNote: document.getElementById("cdStartedNote"),
    progSeg1: document.getElementById("progSeg1"),
    progSeg2: document.getElementById("progSeg2"),
    kickerLabel: document.getElementById("kickerLabel"),
    stepCounter: document.getElementById("stepCounter"),
    step1: document.getElementById("step1"),
    step2: document.getElementById("step2"),
    step3: document.getElementById("step3"),
    linkForm: document.getElementById("linkForm"),
    inputShell: document.getElementById("inputShell"),
    postUrlInput: document.getElementById("postUrlInput"),
    pasteBtn: document.getElementById("pasteBtn"),
    step1Feedback: document.getElementById("step1Feedback"),
    followBtn: document.getElementById("followBtn"),
    followedBtn: document.getElementById("followedBtn"),
    followedLabel: document.getElementById("followedLabel"),
    followedIcon: document.getElementById("followedIcon"),
    step2Feedback: document.getElementById("step2Feedback"),
    backToStep1Btn: document.getElementById("backToStep1Btn"),
    downloadBtn: document.getElementById("downloadBtn"),
    previewBtn: document.getElementById("previewBtn"),
    resetBtn: document.getElementById("resetBtn"),
  };

  let state = {
    step: 1,
    postUrl: "",
    followClicked: false,
    followStartedAt: null,
    followReady: false,
  };

  let followTimerId = null;

  function pad(n) {
    return String(Math.max(0, n)).padStart(2, "0");
  }

  function hydrateConfig() {
    const cleanHandle = String(CONFIG.handle || "").replace(/^@/, "");
    document.querySelectorAll("[data-display-name]").forEach((node) => {
      node.textContent = CONFIG.displayName;
    });
    document.querySelectorAll("[data-brand-subtitle]").forEach((node) => {
      node.textContent = CONFIG.brandSubtitle;
    });
    document.querySelectorAll("[data-avatar]").forEach((img) => {
      if (CONFIG.avatarPath) {
        img.src = CONFIG.avatarPath;
        img.alt = CONFIG.displayName;
      }
    });
    document.querySelectorAll("[data-handle]").forEach((node) => {
      node.textContent = `@${cleanHandle}`;
    });
    document.querySelectorAll("[data-profile-link]").forEach((link) => {
      link.href = CONFIG.profileUrl;
    });
    document.querySelectorAll("[data-post-link]").forEach((link) => {
      link.href = (CONFIG.expectedPostUrl && CONFIG.expectedPostUrl.trim()) || CONFIG.profileUrl;
    });
    if (el.postUrlInput) {
      el.postUrlInput.placeholder = `https://x.com/${cleanHandle}/status/...`;
    }
    if (el.downloadBtn && CONFIG.pdfPath) {
      el.downloadBtn.href = CONFIG.pdfPath;
      el.downloadBtn.download = CONFIG.pdfFilename;
    }
    if (el.previewBtn && CONFIG.pdfPath) {
      el.previewBtn.href = CONFIG.pdfPath;
    }
  }

  /* ==================== GATE PROGRESS STORAGE ==================== */
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved && typeof saved.postUrl === "string") {
        state.postUrl = saved.postUrl;
        if (el.postUrlInput) el.postUrlInput.value = saved.postUrl;
      }
      if (saved && (saved.step === 1 || saved.step === 2 || saved.step === 3)) {
        state.step = saved.step;
      }
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          step: state.step,
          postUrl: state.postUrl,
        })
      );
    } catch {
      // Ignore storage errors.
    }
  }

  /* ==================== 24-HOUR ACCESS WINDOW STORAGE ==================== */
  function readAccessCookie() {
    try {
      const prefix = `${ACCESS_KEY}=`;
      const parts = (document.cookie || "").split(";");
      for (const part of parts) {
        const trimmed = part.trim();
        if (trimmed.startsWith(prefix)) {
          return JSON.parse(decodeURIComponent(trimmed.slice(prefix.length)));
        }
      }
    } catch {
      // Ignore cookie parse/access errors (e.g. file://).
    }
    return null;
  }

  function writeAccessCookie(record) {
    try {
      const encoded = encodeURIComponent(JSON.stringify(record));
      document.cookie = `${ACCESS_KEY}=${encoded}; Max-Age=604800; SameSite=Lax; path=/`;
    } catch {
      // Ignore cookie write errors on restricted protocols.
    }
  }

  function isValidAccessRecord(rec) {
    return (
      rec &&
      typeof rec.firstOpenedAt === "number" &&
      Number.isFinite(rec.firstOpenedAt) &&
      typeof rec.expiresAt === "number" &&
      Number.isFinite(rec.expiresAt) &&
      rec.expiresAt > rec.firstOpenedAt
    );
  }

  function loadOrInitVisitorAccess() {
    let record = null;
    try {
      const raw = localStorage.getItem(ACCESS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (isValidAccessRecord(parsed)) record = parsed;
      }
    } catch {
      // Ignore storage read errors.
    }

    if (!record) {
      const fromCookie = readAccessCookie();
      if (isValidAccessRecord(fromCookie)) {
        record = fromCookie;
      }
    }

    if (!record) {
      const now = Date.now();
      record = {
        firstOpenedAt: now,
        expiresAt: now + CONFIG.challengeHours * 60 * 60 * 1000,
      };
    }

    try {
      localStorage.setItem(ACCESS_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage write errors.
    }
    writeAccessCookie(record);

    return record;
  }

  function startAccessCountdown() {
    if (!el.cdHours || !el.cdMinutes || !el.cdSeconds) return;
    const access = loadOrInitVisitorAccess();

    const renderTick = () => {
      const remainingMs = Math.max(0, access.expiresAt - Date.now());
      const totalSec = Math.floor(remainingMs / 1000);
      const hours = Math.floor(totalSec / 3600);
      const minutes = Math.floor((totalSec % 3600) / 60);
      const seconds = totalSec % 60;

      el.cdHours.textContent = pad(hours);
      el.cdMinutes.textContent = pad(minutes);
      el.cdSeconds.textContent = pad(seconds);

      if (el.cdStartedNote) {
        if (remainingMs === 0) {
          el.cdStartedNote.textContent =
            "Access window ended · Download still stays free.";
        } else {
          el.cdStartedNote.textContent =
            "Limited-time free access · No sign-up required.";
        }
      }
    };

    renderTick();
    setInterval(renderTick, 1000);
  }

  /* ==================== URL VALIDATION ==================== */
  function validateXPostUrl(raw) {
    const value = (raw || "").trim();
    if (!value) {
      return { ok: false, message: "Paste your X post link first." };
    }
    const match = value.match(
      /^https?:\/\/(?:www\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/(\d+)(?:[/?#].*)?$/i
    );
    if (!match) {
      return {
        ok: false,
        message: "Enter a valid X post URL (e.g. https://x.com/handle/status/123456).",
      };
    }
    if (CONFIG.expectedPostUrl && CONFIG.expectedPostUrl.trim()) {
      const expMatch = CONFIG.expectedPostUrl.trim().match(/\/status\/(\d+)/i);
      if (expMatch && match[2] !== expMatch[1]) {
        return {
          ok: false,
          message: "Please paste the link to the exact post for this guide.",
        };
      }
    }
    if (CONFIG.strictHandleMatch) {
      const expected = String(CONFIG.handle || "").replace(/^@/, "").toLowerCase();
      if (match[1].toLowerCase() !== expected) {
        return {
          ok: false,
          message: `Use a post link from @${expected} on X.`,
        };
      }
    }
    return { ok: true, normalized: value };
  }

  /* ==================== PROGRESS BAR & PANEL UI ==================== */
  function showStep(stepNumber) {
    state.step = stepNumber;
    if (el.step1) el.step1.classList.toggle("is-active", stepNumber === 1);
    if (el.step2) el.step2.classList.toggle("is-active", stepNumber === 2);
    if (el.step3) el.step3.classList.toggle("is-active", stepNumber === 3);

    if (stepNumber === 1) {
      if (el.progSeg1) el.progSeg1.style.width = "0%";
      if (el.progSeg2) el.progSeg2.style.width = "0%";
      if (el.stepCounter) el.stepCounter.textContent = "0 / 2";
      if (el.kickerLabel) el.kickerLabel.textContent = CONFIG.kickerStep1;
    } else if (stepNumber === 2) {
      if (el.progSeg1) el.progSeg1.style.width = "100%";
      if (el.progSeg2) el.progSeg2.style.width = "0%";
      if (el.stepCounter) el.stepCounter.textContent = "1 / 2";
      if (el.kickerLabel) el.kickerLabel.textContent = CONFIG.kickerStep2;
      resetFollowCheckUi();
    } else {
      if (el.progSeg1) el.progSeg1.style.width = "100%";
      if (el.progSeg2) el.progSeg2.style.width = "100%";
      if (el.stepCounter) el.stepCounter.textContent = "2 / 2";
      if (el.kickerLabel) el.kickerLabel.textContent = CONFIG.kickerStep3;
    }

    saveState();
  }

  function resetFollowCheckUi() {
    if (followTimerId) {
      clearInterval(followTimerId);
      followTimerId = null;
    }
    state.followClicked = false;
    state.followStartedAt = null;
    state.followReady = false;
    if (el.followedBtn) {
      el.followedBtn.classList.add("is-locked");
      el.followedBtn.setAttribute("aria-disabled", "true");
    }
    if (el.followedLabel) el.followedLabel.textContent = "I followed";
    if (el.followedIcon) el.followedIcon.textContent = "→";
    if (el.step2Feedback) el.step2Feedback.textContent = "";
  }

  function triggerShake(node) {
    if (!node) return;
    node.classList.remove("is-shaking");
    void node.offsetWidth;
    node.classList.add("is-shaking");
  }

  function nudgeFollowBtn() {
    if (!el.followBtn) return;
    el.followBtn.classList.remove("is-nudged");
    void el.followBtn.offsetWidth;
    el.followBtn.classList.add("is-nudged");
  }

  /* ==================== STEP 1 HANDLERS ==================== */
  function setStep1Feedback(text, kind = "error") {
    if (el.step1Feedback) {
      el.step1Feedback.textContent = text;
      el.step1Feedback.classList.toggle("is-info", kind === "info");
    }
    if (el.inputShell) {
      el.inputShell.classList.toggle("is-error", kind === "error" && Boolean(text));
    }
  }

  if (el.pasteBtn) {
    el.pasteBtn.addEventListener("click", async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.readText) {
          const text = await navigator.clipboard.readText();
          if (text && text.trim()) {
            el.postUrlInput.value = text.trim();
            setStep1Feedback("", "info");
            el.postUrlInput.focus();
            return;
          }
        }
        el.postUrlInput.focus();
        setStep1Feedback("Clipboard is empty — paste your link with Ctrl+V.", "info");
      } catch {
        el.postUrlInput.focus();
        setStep1Feedback("Paste blocked by browser — press Ctrl+V inside the box.", "info");
      }
    });
  }

  if (el.postUrlInput) {
    el.postUrlInput.addEventListener("input", () => {
      if (el.inputShell && el.inputShell.classList.contains("is-error")) {
        setStep1Feedback("", "info");
      }
    });
  }

  if (el.linkForm) {
    el.linkForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const result = validateXPostUrl(el.postUrlInput.value);
      if (!result.ok) {
        setStep1Feedback(result.message, "error");
        triggerShake(el.inputShell);
        el.postUrlInput.focus();
        return;
      }
      state.postUrl = result.normalized;
      setStep1Feedback("", "info");
      showStep(2);
    });
  }

  /* ==================== STEP 2: SILENT 3-SECOND FOLLOW GATE ==================== */
  function startFollowTimer() {
    state.followClicked = true;
    state.followStartedAt = Date.now();
    state.followReady = false;
    if (el.step2Feedback) el.step2Feedback.textContent = "";

    if (el.followedBtn) {
      el.followedBtn.classList.add("is-locked");
      el.followedBtn.setAttribute("aria-disabled", "true");
    }

    if (followTimerId) clearInterval(followTimerId);

    const totalMs = CONFIG.followWaitSeconds * 1000;

    const tick = () => {
      const elapsedMs = Date.now() - state.followStartedAt;
      const remainingMs = Math.max(0, totalMs - elapsedMs);

      if (remainingMs > 0) {
        return;
      }

      clearInterval(followTimerId);
      followTimerId = null;
      state.followReady = true;
      if (el.followedBtn) {
        el.followedBtn.classList.remove("is-locked");
        el.followedBtn.setAttribute("aria-disabled", "false");
      }
      if (el.followedLabel) el.followedLabel.textContent = "I followed";
      if (el.followedIcon) el.followedIcon.textContent = "✓";
      if (el.step2Feedback) el.step2Feedback.textContent = "";
    };

    tick();
    followTimerId = setInterval(tick, 100);
  }

  if (el.followBtn) {
    el.followBtn.addEventListener("click", () => {
      if (!state.followReady) {
        startFollowTimer();
      }
    });
  }

  if (el.followedBtn) {
    el.followedBtn.addEventListener("click", () => {
      if (!state.followClicked) {
        if (el.step2Feedback) {
          el.step2Feedback.textContent = "You were too quick! First follow the page on X.";
        }
        triggerShake(el.followedBtn);
        nudgeFollowBtn();
        return;
      }

      if (!state.followReady) {
        if (el.step2Feedback) {
          el.step2Feedback.textContent = "You were too quick! First follow the page on X.";
        }
        triggerShake(el.followedBtn);
        return;
      }

      showStep(3);
    });
  }

  if (el.backToStep1Btn) {
    el.backToStep1Btn.addEventListener("click", () => {
      showStep(1);
    });
  }

  if (el.resetBtn) {
    el.resetBtn.addEventListener("click", () => {
      state.postUrl = "";
      if (el.postUrlInput) el.postUrlInput.value = "";
      resetFollowCheckUi();
      showStep(1);
    });
  }

  /* ==================== INIT ==================== */
  hydrateConfig();
  loadState();
  startAccessCountdown();
  showStep(state.step);
})();
