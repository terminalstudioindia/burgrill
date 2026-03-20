(() => {
  const MAIN_TEXT = "BURGRILL";
  const SUB_TEXT = "INDIA";
  const NOTE_FREQUENCIES = [
    261.63, // C4
    293.66, // D4
    329.63, // E4
    349.23, // F4
    392.0,  // G4
    440.0,  // A4
    493.88, // B4
    523.25  // C5
  ];
  const PRELOADER_LOGO_DELAY = 700;
  const PRELOADER_SUB_DELAY = 320;
  const PRELOADER_MOVE_DURATION = 450;

  const getHeaderTarget = () => {
    const isMobile = window.matchMedia && window.matchMedia("(max-width: 900px)").matches;
    const desktopTarget = document.querySelector(".the-header-desktop__logo__inner");
    const mobileTarget = document.querySelector(".the-header-mobile__logo__inner");
    return (isMobile ? mobileTarget : desktopTarget) || desktopTarget || mobileTarget;
  };

  const shouldShowHeaderLogo = () => {
    if (preloaderDismissed) return true;
    const preloader = document.querySelector(".the-preloader");
    if (!preloader) return true;
    if (preloader.classList.contains("is-loaded")) return true;
    const style = window.getComputedStyle(preloader);
    if (style.opacity === "0" || style.display === "none" || style.visibility === "hidden") {
      return true;
    }
    return false;
  };

  let audioContext = null;
  let audioUnlocked = false;
  let preloaderDismissed = false;
  let idleJiggleRunning = false;
  let idleJiggleTimeout = null;
  let idleJiggleLogo = null;

  const getAudioEnabled = () => {
    try {
      const raw = window.localStorage?.getItem("audio");
      if (!raw) return true;
      const parsed = JSON.parse(raw);
      if (typeof parsed?.isAudioEnabled === "boolean") {
        return parsed.isAudioEnabled;
      }
    } catch {}
    return true;
  };

  const ensureAudioContext = () => {
    if (audioContext) return audioContext;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    audioContext = new AudioCtx();
    return audioContext;
  };

  const unlockAudio = () => {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    audioUnlocked = true;
  };

  const playNote = (index = 0, volumeScale = 1) => {
    if (!getAudioEnabled()) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const startTone = () => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const freq = NOTE_FREQUENCIES[index % NOTE_FREQUENCIES.length];
      const volume = Math.max(0, Math.min(1, volumeScale));

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.18 * volume, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    };

    if (ctx.state !== "running") {
      ctx.resume().then(() => {
        audioUnlocked = true;
        startTone();
      }).catch(() => {});
      return;
    }

    startTone();
  };

  const createLine = (text, className, addShadow = false) => {
    const line = document.createElement("div");
    line.className = `preloader-text-line ${className}`;
    [...text].forEach((char, index) => {
      const span = document.createElement("span");
      span.className = addShadow ? "letter text-shadow" : "letter";
      span.style.setProperty("--i", index.toString());
      span.dataset.noteIndex = index.toString();
      span.textContent = char === " " ? "\u00A0" : char;
      line.appendChild(span);
    });
    return line;
  };

  const buildLogo = (context) => {
    const logo = document.createElement("div");
    logo.className = "the-preloader__logo preloader-text-logo";
    logo.dataset.context = context;
    logo.setAttribute("data-v-2fa055d1", "");

    const mainLine = createLine(MAIN_TEXT, "main", true);
    logo.appendChild(mainLine);

    if (SUB_TEXT) {
      const subLine = createLine(SUB_TEXT, "sub");
      logo.appendChild(subLine);
    }

    if (context === "header") {
      logo.classList.add("header-logo");
    }

    return logo;
  };

  const bindLetterEffects = (logo) => {
    if (!logo || logo.dataset.bound === "true") return;
    logo.dataset.bound = "true";

    const letters = logo.querySelectorAll(".letter");
    letters.forEach((letter, i) => {
      const noteIndex = Number(letter.dataset.noteIndex || i);

      letter.addEventListener("mouseenter", () => {
        if (!audioUnlocked) unlockAudio();
        playNote(noteIndex);
      });

      letter.addEventListener("pointerdown", () => {
        if (!audioUnlocked) unlockAudio();
        playNote(noteIndex);
      });
    });
  };

  const stopIdleJiggle = () => {
    idleJiggleRunning = false;
    if (idleJiggleTimeout) {
      clearTimeout(idleJiggleTimeout);
      idleJiggleTimeout = null;
    }
    if (idleJiggleLogo) {
      idleJiggleLogo.classList.remove("is-auto-idle");
    }
  };

  const runIdleJiggle = () => {
    if (!idleJiggleRunning) return;
    const preloader = document.querySelector(".the-preloader");
    if (!preloader || preloader.classList.contains("is-loaded") || preloaderDismissed) {
      stopIdleJiggle();
      return;
    }

    const logo = idleJiggleLogo;
    const letters = logo ? Array.from(logo.querySelectorAll(".letter")) : [];
    if (!logo || letters.length === 0) {
      idleJiggleTimeout = setTimeout(runIdleJiggle, 200);
      return;
    }

    const available = letters.filter((letter) => !letter.classList.contains("is-auto-jiggle"));
    const pool = available.length ? available : letters;
    const target = pool[Math.floor(Math.random() * pool.length)];
    if (target && !target.matches(":hover")) {
      target.classList.add("is-auto-jiggle");
      const lift = 6 + Math.random() * 4;
      const dip = 1 + Math.random() * 1.5;
      const duration = 420 + Math.random() * 180;
      target
        .animate(
          [
            { transform: "translateY(0)" },
            { transform: `translateY(-${lift}px)` },
            { transform: `translateY(${dip}px)` },
            { transform: "translateY(0)" }
          ],
          { duration, easing: "cubic-bezier(.25,1,.5,1)" }
        )
        .addEventListener(
          "finish",
          () => {
            target.classList.remove("is-auto-jiggle");
          },
          { once: true }
        );

      if (audioUnlocked) {
        const noteIndex = Number(target.dataset.noteIndex || 0);
        playNote(noteIndex, 0.6);
      }
    }

    idleJiggleTimeout = setTimeout(runIdleJiggle, 120 + Math.random() * 160);
  };

  const startIdleJiggle = (logo) => {
    if (!logo) return;
    if (idleJiggleRunning && idleJiggleLogo === logo) return;
    idleJiggleLogo = logo;
    idleJiggleRunning = true;
    logo.classList.add("is-auto-idle");
    runIdleJiggle();
  };

  const syncIdleJiggle = (logo) => {
    const preloader = document.querySelector(".the-preloader");
    const shouldRun =
      !!preloader &&
      !preloader.classList.contains("is-loaded") &&
      !preloaderDismissed;
    if (shouldRun) {
      startIdleJiggle(logo);
    } else {
      stopIdleJiggle();
    }
  };

  const ensurePreloaderLogo = () => {
    if (preloaderDismissed) {
      const existing = document.querySelector('.preloader-text-logo[data-context="preloader"]');
      if (existing) {
        existing.remove();
      }
      stopIdleJiggle();
      return null;
    }
    const canvas = document.querySelector(".the-preloader__logo");
    if (!canvas) return null;

    let logo = document.querySelector('.preloader-text-logo[data-context="preloader"]');
    if (!logo) {
      logo = buildLogo("preloader");
      const parent = canvas.parentElement;
      if (parent) parent.appendChild(logo);
    }

    const parent = canvas.parentElement;
    if (parent && logo.parentElement !== parent) {
      parent.appendChild(logo);
    }

    const inPreloader = !!canvas.closest(".the-preloader");
    canvas.style.opacity = inPreloader ? "1" : "0";
    canvas.style.pointerEvents = "none";

    bindLetterEffects(logo);
    stageLogo(logo, parent);
    syncIdleJiggle(logo);

    return logo;
  };

  const ensureHeaderLogo = () => {
    const headerTarget = getHeaderTarget();
    if (!headerTarget) return null;

    let logo = document.querySelector('.preloader-text-logo[data-context="header"]');
    if (!logo) {
      logo = buildLogo("header");
      headerTarget.appendChild(logo);
    } else if (logo.parentElement !== headerTarget) {
      headerTarget.appendChild(logo);
    }

    bindLetterEffects(logo);
    if (shouldShowHeaderLogo()) {
      logo.classList.add("is-visible");
    } else {
      logo.classList.remove("is-visible");
    }
    return logo;
  };

  const ensureLogo = () => {
    ensurePreloaderLogo();
    ensureHeaderLogo();
  };

  const stageLogo = (logo, parent) => {
    if (!logo || logo.dataset.context === "header" || logo.dataset.staged === "true") return;
    const inPreloader = parent?.closest(".the-preloader");
    if (!inPreloader) {
      logo.classList.add("is-show-main", "is-show-sub");
      return;
    }
    logo.dataset.staged = "true";
    logo.classList.add("is-staged");
    requestAnimationFrame(() => {
      setTimeout(() => {
        logo.classList.add("is-show-main");
        setTimeout(() => {
          logo.classList.add("is-show-sub");
        }, PRELOADER_SUB_DELAY);
      }, PRELOADER_LOGO_DELAY);
    });
  };

  const init = () => {
    document.addEventListener(
      "pointerdown",
      () => {
        if (!audioUnlocked) unlockAudio();
      },
      { once: true }
    );
    ensureLogo();
    const observer = new MutationObserver(() => ensureLogo());
    observer.observe(document.documentElement, { childList: true, subtree: true });

    const attachStartHandler = () => {
      const startButton = document.querySelector(".the-preloader__button");
      const preloaderLogo = document.querySelector('.preloader-text-logo[data-context="preloader"]');
      const headerLogo = ensureHeaderLogo();
      if (!startButton || !preloaderLogo || !headerLogo || startButton.dataset.bound === "true") return;

      startButton.dataset.bound = "true";
      startButton.addEventListener("click", () => {
        if (!preloaderLogo || !headerLogo) return;
        preloaderDismissed = true;
        stopIdleJiggle();

        headerLogo.classList.add("is-visible");

        const preloaderCanvas = document.querySelector(".the-preloader .the-preloader__logo");
        if (preloaderCanvas) {
          preloaderCanvas.style.opacity = "0";
        }

        const headerTarget = getHeaderTarget();
        if (!headerTarget) {
          preloaderLogo.style.opacity = "0";
          headerLogo.classList.add("is-visible");
          return;
        }

        const startRect = preloaderLogo.getBoundingClientRect();
        const targetRect = headerTarget.getBoundingClientRect();
        const scale = targetRect.width / startRect.width;
        const dx = targetRect.left - startRect.left;
        const dy = targetRect.top - startRect.top;

        const ghost = preloaderLogo.cloneNode(true);
        ghost.dataset.context = "ghost";
        ghost.classList.add("preloader-text-logo--ghost", "is-floating");
        ghost.style.position = "fixed";
        ghost.style.left = `${startRect.left}px`;
        ghost.style.top = `${startRect.top}px`;
        ghost.style.width = `${startRect.width}px`;
        ghost.style.height = `${startRect.height}px`;
        ghost.style.margin = "0";
        ghost.style.transformOrigin = "top left";
        ghost.style.transition = `transform ${PRELOADER_MOVE_DURATION}ms cubic-bezier(.25,1,.5,1), opacity 0.2s ease`;
        ghost.style.transform = "translate(0, 0) scale(1)";
        ghost.style.pointerEvents = "none";
        document.body.appendChild(ghost);

        preloaderLogo.classList.add("is-dismissed");
        preloaderLogo.style.opacity = "0";
        preloaderLogo.style.pointerEvents = "none";

        requestAnimationFrame(() => {
          ghost.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
        });

        const cleanup = () => {
          ghost.remove();
          headerLogo.classList.add("is-visible");
        };

        ghost.addEventListener("transitionend", cleanup, { once: true });
        setTimeout(cleanup, PRELOADER_MOVE_DURATION + 100);
      });
    };

    attachStartHandler();
    const startObserver = new MutationObserver(() => attachStartHandler());
    startObserver.observe(document.documentElement, { childList: true, subtree: true });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

(() => {
  const EMAIL = "hello@terminal.studio";
  const LEGACY_EMAIL = "mail@tubikstudio.com";
  const EMAIL_SELECTOR = ".the-nav__item.--email";

  const updateEmailLinks = () => {
    const links = document.querySelectorAll(EMAIL_SELECTOR);
    links.forEach((link) => {
      if (!link) return;
      link.setAttribute("href", `mailto:${EMAIL}`);
      link.dataset.email = EMAIL;
    });
  };

  const fallbackCopy = (text) => {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "absolute";
    area.style.left = "-9999px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand("copy");
    } catch {}
    area.remove();
  };

  const copyEmail = () => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(EMAIL).catch(() => fallbackCopy(EMAIL));
      return;
    }
    fallbackCopy(EMAIL);
  };

  const bindEmailCopy = () => {
    const links = document.querySelectorAll(EMAIL_SELECTOR);
    links.forEach((link) => {
      if (!link || link.dataset.emailOverride === "true") return;
      link.dataset.emailOverride = "true";
      link.addEventListener(
        "click",
        (event) => {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation();
          copyEmail();
        },
        { capture: true }
      );
    });
  };

  const patchClipboardWrite = () => {
    if (!navigator?.clipboard?.writeText) return;
    if (navigator.clipboard.__emailOverridePatched) return;
    const original = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = (text) => {
      const next = text === LEGACY_EMAIL ? EMAIL : text;
      return original(next);
    };
    navigator.clipboard.__emailOverridePatched = true;
  };

  const applyEmailOverrides = () => {
    updateEmailLinks();
    bindEmailCopy();
    patchClipboardWrite();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyEmailOverrides);
  } else {
    applyEmailOverrides();
  }

  const observer = new MutationObserver(() => applyEmailOverrides());
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
