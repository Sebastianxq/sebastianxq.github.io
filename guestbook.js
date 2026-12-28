(() => {
  const form = document.querySelector("#guestbook-form");
  const fields = form.querySelector("fieldset");
  const submit = form.querySelector("button");
  const submitStatus = document.querySelector("#guestbook-submit-status");
  const readStatus = document.querySelector("#guestbook-read-status");
  const entries = document.querySelector("#guestbook-entries");
  const older = document.querySelector("#guestbook-older");

  const preview = document.querySelector("#guestbook-local-preview");
  const previewOrigin = new URL(preview.querySelector("a").href).origin;
  const local = location.protocol === "file:" ||
    ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

  if (local && location.origin !== previewOrigin) {
    form.hidden = true;
    document.querySelector("#guestbook-signatures").hidden = true;
    preview.hidden = false;
    return;
  }

  const endpoint = new URL(local ? "/api/guestbook" : form.dataset.endpoint, location.href);
  const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
  let nextBefore = null;

  function renderEntry(entry) {
    const item = document.createElement("li");
    const header = document.createElement("header");
    const name = document.createElement("strong");
    const time = document.createElement("time");
    const message = document.createElement("p");

    name.textContent = entry.name;
    time.dateTime = entry.created_at;
    time.textContent = dateFormat.format(new Date(entry.created_at));
    message.textContent = entry.message;
    header.append(name, time);
    item.append(header, message);
    return item;
  }

  async function loadEntries() {
    older.disabled = true;
    readStatus.textContent = "Loading signatures…";
    const url = new URL(endpoint);
    if (nextBefore !== null) url.searchParams.set("before", nextBefore);

    try {
      const response = await fetch(url, { credentials: "omit" });
      if (!response.ok) throw new Error("Guestbook entries unavailable");
      const page = await response.json();
      entries.append(...page.entries.map(renderEntry));
      nextBefore = page.nextBefore;
      older.hidden = nextBefore === null;
      readStatus.textContent = entries.children.length ? "" : "No signatures yet.";
    } catch {
      readStatus.textContent = "Couldn’t load signatures. Try again in a moment.";
    } finally {
      older.disabled = false;
    }
  }

  older.addEventListener("click", loadEntries);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    submitStatus.textContent = "Saving your message…";

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "omit",
        body: new URLSearchParams(new FormData(form))
      });
      const result = await response.json();
      if (!response.ok) {
        submitStatus.textContent = result.error || "Couldn’t save your message. Please try again.";
        return;
      }
      form.reset();
      submitStatus.textContent = "Thanks for signing! Your message is waiting for approval.";
    } catch {
      submitStatus.textContent = "Couldn’t save your message. Please try again.";
    } finally {
      submit.disabled = false;
    }
  });

  fields.disabled = false;
  void loadEntries();
})();
