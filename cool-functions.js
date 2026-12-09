window.helloFriend = () => {
  const bytes = [
    32, 30, 249, 209, 224, 156, 109, 119, 42, 14, 19, 175, 209, 173, 162, 67,
    13, 107, 0, 227, 196, 158, 169, 157, 97, 65, 46, 9, 169, 195, 171, 148,
    221, 126, 89, 33, 30, 232, 139, 189, 138, 91
  ];
  return bytes.reduce((text, byte, i) => String.fromCharCode(byte ^ ((93 + 29 * i) & 255)) + text, "");
};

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
  const interactive = "a, button, input, textarea, select, [role='button']";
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
    const paused = audio.paused || audio.ended;
    toggle.textContent = paused ? "▶" : "▌▌";
    toggle.setAttribute("aria-label", paused ? "Play" : "Pause");
    updatePosition();
  }

  for (const event of ["play", "pause", "ended"]) {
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
    status.textContent = "Majula could not load. Press Play to retry.";
    updateControls();
  });

  toggle.addEventListener("click", async () => {
    if (!audio.paused && !audio.ended) {
      audio.pause();
      return;
    }

    status.textContent = "";
    if (!audio.hasAttribute("src") || audio.error) audio.src = audio.dataset.src;
    try {
      await audio.play();
    } catch (error) {
      if (error.name === "AbortError" || audio.error) return;
      status.textContent = "Press Play to try again.";
    }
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
  toggle.disabled = false;
})();
