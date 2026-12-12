const CONFIRM_ABOVE = 20;

const list = document.getElementById("url-list");
const status = document.getElementById("status");
const openButton = document.getElementById("open");
const makeGroup = document.getElementById("make-group");
const groupName = document.getElementById("group-name");
const eolSelect = document.getElementById("eol");
const titlesBox = document.getElementById("titles");
const titleStyle = document.getElementById("title-style");
const showBoth = document.getElementById("show-both");
const menuMode = document.getElementById("menu-mode");
const copyOne = document.getElementById("copy");
const copyBoth = document.getElementById("copy-both");

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// ---------- Group name only matters when grouping ----------

let groupTouched = false; // the user set the group options themselves

makeGroup.addEventListener("change", () => {
  groupTouched = true;
  groupName.disabled = !makeGroup.checked;
  if (makeGroup.checked) groupName.select();
});
groupName.addEventListener("input", () => { groupTouched = true; });

// ---------- Line-ending preference ----------

chrome.storage.sync.get("eol").then(({ eol }) => {
  eolSelect.value = eol || "auto";
});
eolSelect.addEventListener("change", () => {
  if (eolSelect.value === "auto") chrome.storage.sync.remove("eol");
  else chrome.storage.sync.set({ eol: eolSelect.value });
});

// ---------- Title preferences ----------

// The collapsed options box says what a copy will do, so it rarely needs opening.
function summarizeOptions() {
  const titles = titlesBox.checked
    ? `titles as ${titleStyle.value === "markdown" ? "Markdown" : "# lines"}`
    : "URLs only";
  const menu = menuMode.value === "both" ? ", 2 menu items" : "";
  document.getElementById("options-summary").textContent = `(${titles}${menu})`;
}

function showTitleOptions() {
  summarizeOptions();
  copyOne.hidden = showBoth.checked;
  copyBoth.hidden = !showBoth.checked;
  // The style matters whenever titles can be copied.
  titleStyle.disabled = !titlesBox.checked && !showBoth.checked && menuMode.value !== "both";
}

chrome.storage.sync.get(["titles", "titleStyle", "showBoth", "menuMode"]).then((saved) => {
  titlesBox.checked = saved.titles === true;
  titleStyle.value = saved.titleStyle === "markdown" ? "markdown" : "heading";
  showBoth.checked = saved.showBoth === true;
  menuMode.value = saved.menuMode === "both" ? "both" : "single";
  showTitleOptions();
});
titlesBox.addEventListener("change", () => {
  chrome.storage.sync.set({ titles: titlesBox.checked });
  showTitleOptions();
});
titleStyle.addEventListener("change", () => {
  chrome.storage.sync.set({ titleStyle: titleStyle.value });
  summarizeOptions();
});

// Remember whether the options box was left open.
const optionsBox = document.getElementById("options");
optionsBox.open = localStorage.getItem("optionsOpen") === "1";
optionsBox.addEventListener("toggle", () => {
  localStorage.setItem("optionsOpen", optionsBox.open ? "1" : "0");
});
showBoth.addEventListener("change", () => {
  chrome.storage.sync.set({ showBoth: showBoth.checked });
  showTitleOptions();
});
menuMode.addEventListener("change", () => {
  chrome.storage.sync.set({ menuMode: menuMode.value });
  showTitleOptions();
});

// ---------- Help ----------

document.getElementById("help").addEventListener("click", (event) => {
  event.preventDefault();
  chrome.tabs.create({ url: "help.html" });
  window.close();
});

// ---------- Keyboard shortcut hint ----------

const SHORTCUT_LABELS = [
  ["copy-urls", "copy"],
  ["copy-with-titles", "with titles"],
  ["copy-urls-only", "URLs only"]
];

chrome.commands.getAll().then((commands) => {
  const hint = document.getElementById("shortcut-hint");
  const keyFor = (name) => commands.find((c) => c.name === name)?.shortcut;
  const set = SHORTCUT_LABELS.filter(([name]) => keyFor(name));
  set.forEach(([name, label], i) => {
    if (i) hint.append(" · ");
    const kbd = document.createElement("kbd");
    kbd.textContent = keyFor(name);
    hint.append(kbd, ` ${label}`);
  });
  // Keys can be unset, or unavailable when another extension already uses them.
  if (set.length < SHORTCUT_LABELS.length) {
    const ua = navigator.userAgent;
    const where = ua.includes("Firefox/")
      ? "about:addons (gear menu, Manage Extension Shortcuts)"
      : `${ua.includes("Edg/") ? "edge" : "chrome"}://extensions/shortcuts`;
    if (set.length) hint.append(document.createElement("br"));
    hint.append(`Set ${set.length ? "more" : "copy"} shortcuts at ${where}`);
  }
  hint.hidden = false;
});

// ---------- Opening pasted URLs ----------

let pendingConfirm = null; // the exact list the user was asked to confirm

function resetConfirm() {
  pendingConfirm = null;
  openButton.classList.remove("confirm");
  openButton.textContent = "Open pasted URLs";
}
list.addEventListener("input", () => {
  resetConfirm();
  applyGroupHeading();
});

// A list copied from a whole group starts with "## Group name": offer that
// as the new group, unless the user already chose group options themselves.
function applyGroupHeading() {
  if (groupTouched) return;
  const name = groupHeading(list.value);
  if (!name) return;
  makeGroup.checked = true;
  groupName.disabled = false;
  groupName.value = name;
}



// What was left out of the paste, e.g. " Skipped 2 duplicates, 1 suspicious link."
function leftOutNote({ skipped, duplicates, suspicious }) {
  const parts = [];
  if (duplicates) parts.push(plural(duplicates, "duplicate"));
  if (suspicious) parts.push(`${plural(suspicious, "suspicious link")} (a name before the site address)`);
  if (skipped) parts.push(`${plural(skipped, "line")} without a link`);
  return parts.length ? ` Skipped ${parts.join(", ")}.` : "";
}

openButton.addEventListener("click", () => {
  const parsed = parseUrlList(list.value);
  const { urls } = parsed;
  if (!urls.length) {
    status.textContent = `No http or https links found.${leftOutNote(parsed)}`;
    return;
  }

  // Ask once before opening a large batch.
  if (urls.length > CONFIRM_ABOVE && pendingConfirm !== list.value) {
    pendingConfirm = list.value;
    openButton.classList.add("confirm");
    openButton.textContent = `Really open ${urls.length} tabs? Click again to confirm`;
    status.textContent = "";
    return;
  }
  resetConfirm();

  status.textContent = `Opening ${plural(urls.length, "tab")}…`;
  chrome.runtime.sendMessage({
    type: "OPEN_URL_LIST",
    urls,
    makeGroup: makeGroup.checked,
    groupTitle: groupName.value
  }, (result) => {
    if (chrome.runtime.lastError) {
      status.textContent = chrome.runtime.lastError.message;
    } else if (result?.failure) {
      status.textContent = `Opened ${result.count} of ${result.total}. ${result.failure}`;
    } else if (result?.ok) {
      const note = leftOutNote(parsed);
      status.textContent = `Opened ${plural(result.count, "tab")}.${note}`;
    } else {
      status.textContent = result?.error || "Could not open URLs.";
    }
  });
});

// ---------- Copying ----------

// withTitles: true/false, or undefined to follow the "Include tab titles" box.
function copy(withTitles) {
  const titled = withTitles ?? titlesBox.checked;
  chrome.runtime.sendMessage({ type: "COPY_ACTIVE_SELECTION", withTitles }, (result) => {
    if (chrome.runtime.lastError) {
      status.textContent = chrome.runtime.lastError.message;
    } else if (result?.ok) {
      status.textContent = `Copied ${plural(result.count, "URL")}${titled ? " with titles" : ""}.`;
    } else {
      status.textContent = result?.error || "Could not copy URLs.";
    }
  });
}

copyOne.addEventListener("click", () => copy());
document.getElementById("copy-urls").addEventListener("click", () => copy(false));
document.getElementById("copy-titles").addEventListener("click", () => copy(true));
