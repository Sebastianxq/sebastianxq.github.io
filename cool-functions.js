window.helloFriend = () => {
  const bytes = [
    32, 30, 249, 209, 224, 156, 109, 119, 42, 14, 19, 175, 209, 173, 162, 67,
    13, 107, 0, 227, 196, 158, 169, 157, 97, 65, 46, 9, 169, 195, 171, 148,
    221, 126, 89, 33, 30, 232, 139, 189, 138, 91
  ];
  return bytes.reduce((text, byte, i) => String.fromCharCode(byte ^ ((93 + 29 * i) & 255)) + text, "");
};

const olderNotebookEntries = document.querySelector("#notebook-older");
if (olderNotebookEntries) {
  olderNotebookEntries.prepend(...document.querySelectorAll("#notebook-recent > li:nth-child(n + 4)"));
}

(() => {
  const counter = document.querySelector("#visitor-counter");
  const endpoint = counter.dataset.endpoint;
  if (!endpoint || location.protocol !== "https:") return;

  const key = "counted-visit";
  let method = "GET";
  try {
    if (!localStorage.getItem(key)) method = "POST";
  } catch {}

  fetch(endpoint, { method, credentials: "omit" })
    .then((response) => response.ok ? response.json() : null)
    .then((result) => {
      const count = result?.count;
      if (!Number.isSafeInteger(count) || count < 0) return;
      if (method === "POST") {
        try { localStorage.setItem(key, "1"); } catch {}
      }

      const digits = Array.from(String(count).padStart(6, "0"), (digit) => {
        const tile = document.createElement("span");
        tile.setAttribute("aria-hidden", "true");
        tile.textContent = digit;
        return tile;
      });
      const label = counter.querySelector(".counter-label");
      label.textContent = `${count.toLocaleString()} unique browsers`;
      counter.replaceChildren(...digits, label);
    })
    .catch(() => {});
})();

(() => {
  if (!matchMedia("(any-pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;

  const points = Array(8).fill(null);
  const interactive = "a, button, input, textarea, select, .taskbar-start summary, [role='button']";
  let trail;
  let newestPoint = null;
  let frameId = 0;
  let lastDraw = -Infinity;

  function drawTrail(now) {
    frameId = 0;
    if (now - lastDraw >= 30) {
      lastDraw = now;
      points.pop();
      points.unshift(newestPoint);
      newestPoint = null;

      trail.forEach((mark, index) => {
        const point = points[index];
        mark.hidden = !point;
        if (!point) return;
        mark.classList.toggle("is-link", point.overLink);
        mark.style.transform = `translate3d(${point.x}px, ${point.y}px, 0)`;
      });
    }
    if (newestPoint || points.some(Boolean)) frameId = requestAnimationFrame(drawTrail);
  }

  function clearTrail() {
    cancelAnimationFrame(frameId);
    frameId = 0;
    newestPoint = null;
    points.fill(null);
    trail?.forEach((mark) => { mark.hidden = true; });
  }

  addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    trail ??= points.map(() => {
      const mark = document.createElement("span");
      mark.className = "cursor-trail";
      mark.hidden = true;
      mark.setAttribute("aria-hidden", "true");
      document.body.append(mark);
      return mark;
    });

    newestPoint = {
      x: event.clientX,
      y: event.clientY,
      overLink: event.target instanceof Element && Boolean(event.target.closest(interactive))
    };
    if (!frameId) frameId = requestAnimationFrame(drawTrail);
  }, { passive: true });

  document.documentElement.addEventListener("pointerleave", clearTrail);
  addEventListener("blur", clearTrail);
})();

(() => {
  const audio = document.querySelector("#soundtrack");
  const tracks = document.querySelectorAll("#playlist .player-track");
  const count = document.querySelector("#track-number");
  const previous = document.querySelector("#player-prev");
  const next = document.querySelector("#player-next");
  const toggle = document.querySelector("#player-toggle");
  const stop = document.querySelector("#player-stop");
  const seek = document.querySelector("#player-seek");
  const elapsed = document.querySelector("#player-elapsed");
  const duration = document.querySelector("#player-duration");
  const status = document.querySelector("#player-status");

  if (!audio.canPlayType('audio/webm; codecs="opus"')) {
    status.textContent = "This browser can’t play WebM audio.";
    return;
  }

  let trackIndex = 0;

  function formatTime(seconds) {
    const wholeSeconds = Math.floor(seconds);
    const minutes = Math.floor(wholeSeconds / 60);
    const remainder = String(wholeSeconds % 60).padStart(2, "0");
    return `${minutes}:${remainder}`;
  }

  function updatePosition() {
    seek.value = Math.floor(audio.currentTime);
    elapsed.textContent = formatTime(audio.currentTime);
    seek.setAttribute("aria-valuetext", elapsed.textContent);
    stop.disabled = audio.paused && audio.currentTime === 0;
  }

  function updateControls() {
    const paused = audio.paused || audio.ended || audio.error;
    toggle.textContent = paused ? "▶" : "▌▌";
    toggle.setAttribute("aria-label", paused ? "Play" : "Pause");
    updatePosition();
  }

  for (const event of ["play", "pause"]) {
    audio.addEventListener(event, updateControls);
  }
  audio.addEventListener("timeupdate", updatePosition);
  audio.addEventListener("loadedmetadata", () => {
    if (!Number.isFinite(audio.duration)) return;
    seek.max = Math.floor(audio.duration);
    seek.disabled = false;
    duration.textContent = formatTime(audio.duration);
    updatePosition();
  });
  audio.addEventListener("error", () => {
    seek.disabled = true;
    status.textContent = "Track could not load. Press Play to retry.";
    updateControls();
  });

  async function playTrack() {
    status.textContent = "";
    if (!audio.hasAttribute("src") || audio.error) audio.src = tracks[trackIndex].dataset.src;
    try {
      await audio.play();
    } catch (error) {
      if (error.name === "AbortError" || audio.error) return;
      status.textContent = "Press Play to try again.";
    }
  }

  function changeTrack(step, play = !audio.paused && !audio.error) {
    tracks[trackIndex].hidden = true;
    trackIndex = (trackIndex + step + tracks.length) % tracks.length;
    const track = tracks[trackIndex];
    track.hidden = false;
    const title = track.querySelector("strong").textContent;
    const number = String(trackIndex + 1).padStart(2, "0");
    count.textContent = `${number}/${String(tracks.length).padStart(2, "0")}`;

    // Release the previous file without fetching the new one while paused.
    if (audio.hasAttribute("src")) {
      audio.removeAttribute("src");
      audio.load();
    }
    status.textContent = "";
    duration.textContent = formatTime(Number(track.dataset.duration));
    seek.disabled = true;
    seek.setAttribute("aria-label", `Seek within ${title}`);
    updateControls();
    if (play) playTrack();
  }

  previous.addEventListener("click", () => changeTrack(-1));
  next.addEventListener("click", () => changeTrack(1));
  audio.addEventListener("ended", () => {
    if (audio.ended) changeTrack(1, true);
  });
  toggle.addEventListener("click", () => {
    if (audio.paused || audio.ended || audio.error) playTrack();
    else audio.pause();
  });
  stop.addEventListener("click", () => {
    audio.pause();
    audio.currentTime = 0;
    updateControls();
  });
  seek.addEventListener("input", () => {
    audio.currentTime = Number(seek.value);
    updatePosition();
  });
  previous.disabled = false;
  next.disabled = false;
  toggle.disabled = false;
})();

(() => {
  const tipPanel = document.getElementById("tip-panel");
  const tipText = document.getElementById("tip-text");
  const autoplayButton = document.getElementById("tip-autoplay");
  const nextButton = document.getElementById("tip-next");
  const tips = [
    tipText.textContent,
    "I placed first at the Army Research Lab's inaugural Ghidra Hackathon in 2021.",
    "The homepage loads under 1 MB before music playback, and most of that is GIFs.",
    "I crossed 500,000 Gamerscore by unlocking O.G. in 50 Cent: Blood on the Sand.",
    "I took first place at Sandia's Tracer Fire cybersecurity event in 2021.",
    "GIFs farther down the page load as you scroll near them.",
    "I hit 1 million TrueAchievement points with Dragon of Legend in Yakuza Kiwami.",
    "I received LULAC's Defender of Freedom Award in 2023 for my community outreach.",
    "The soundtrack starts downloading when you press Play.",
    "I earned all 33 achievements in RUINER, the game that inspired this site's favicon.",
    "I earned my GIAC Penetration Tester certification in March 2025.",
    "Holiday versions that swap automatically are on the to-do list.",
    "I scored over 25,000 TrueAchievement points in Halo: The Master Chief Collection alone.",
    "I was selected for CyberCorps' Scholarship for Service for the 2019–2021 school years.",
  ];
  let tipIndex = 0;
  let timer;
  let autoplay = !matchMedia("(prefers-reduced-motion: reduce)").matches;

  function nextTip(announce) {
    tipIndex = (tipIndex + 1) % tips.length;
    tipText.setAttribute("aria-live", announce ? "polite" : "off");
    tipText.textContent = tips[tipIndex];
  }

  function scheduleTips() {
    clearInterval(timer);
    if (autoplay && !tipPanel.closest("[hidden]")) {
      timer = setInterval(() => nextTip(false), 10_000);
    }
  }

  function updateAutoplay() {
    autoplayButton.textContent = autoplay ? "Pause" : "Resume";
    autoplayButton.setAttribute("aria-label", `${autoplayButton.textContent} tips`);
    tipText.setAttribute("aria-live", autoplay ? "off" : "polite");
    scheduleTips();
  }

  autoplayButton.addEventListener("click", () => {
    autoplay = !autoplay;
    updateAutoplay();
  });
  nextButton.addEventListener("click", () => {
    nextTip(true);
    scheduleTips();
  });
  tipPanel.querySelector(".tip-controls").hidden = false;
  updateAutoplay();

  const restore = new Map();
  for (const button of document.querySelectorAll(".window-minimize")) {
    const panel = document.getElementById(button.getAttribute("aria-controls"));
    const name = button.getAttribute("aria-label").slice("Minimize ".length);
    const setExpanded = (expanded) => {
      panel.hidden = !expanded;
      button.textContent = expanded ? "_" : "□";
      button.setAttribute("aria-expanded", String(expanded));
      button.setAttribute("aria-label", `${expanded ? "Minimize" : "Restore"} ${name}`);
      if (panel.contains(tipPanel)) scheduleTips();
    };
    restore.set(button.closest(".window"), () => setExpanded(true));
    button.addEventListener("click", () => setExpanded(panel.hidden));
    button.hidden = false;
  }

  function restoreLinkTarget(fragment) {
    const target = document.getElementById(fragment.slice(1));
    if (target) restore.get(target.closest(".window"))?.();
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (link) restoreLinkTarget(link.hash);
  });
  addEventListener("hashchange", () => restoreLinkTarget(location.hash));
})();

(() => {
  const start = document.querySelector(".taskbar-start");
  const button = start.querySelector("summary");
  const clock = document.getElementById("taskbar-clock");

  document.addEventListener("click", (event) => {
    if (start.open && !button.contains(event.target)) start.open = false;
  });
  document.addEventListener("focusin", (event) => {
    if (start.open && !start.contains(event.target)) start.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (start.open && event.key === "Escape") {
      start.open = false;
      button.focus();
    }
  });

  function updateClock() {
    const now = new Date();
    clock.textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    setTimeout(updateClock, 60_000 - now.getTime() % 60_000);
  }
  updateClock();
})();
