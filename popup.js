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

// A list copied across groups has several "## Group" sections (or one plus
// links in no group). Then an extra checkbox, "Keep the groups from the
// list", appears; while it is ticked it replaces the single-group option.
const keepGroups = document.getElementById("keep-groups");
const keepGroupsRow = document.getElementById("keep-groups-row");
let severalGroups = false;

const keepingGroups = () => severalGroups && keepGroups.checked;

function updateGroupControls() {
  makeGroup.disabled = keepingGroups();
  groupName.disabled = keepingGroups() || !makeGroup.checked;
}
keepGroups.addEventListener("change", updateGroupControls);

// Reads the group headings in the pasted list. A list copied from one group
// starts with "## Group name": that ticks "Put these tabs in a new group" and
// fills in the name, unless the user already chose group options themselves.
function applyGroupHeading() {
  const { links, groupNames } = parseUrlList(list.value);
  const ids = new Set(links.map((link) => link.groupId));
  const names = [...ids].filter((id) => id !== NO_GROUP).map((id) => groupNames[id]);
  severalGroups = names.length > 1 || (names.length === 1 && ids.has(NO_GROUP));
  keepGroupsRow.hidden = !severalGroups;
  document.getElementById("keep-groups-label").textContent = names.length === 1
    ? `Keep the group from the list: ${names[0]}`
    : `Keep the ${names.length} groups from the list: ${names.join(", ")}`;
  if (names.length === 1 && !severalGroups && !groupTouched) {
    makeGroup.checked = true;
    groupName.value = names[0];
  }
  updateGroupControls();
}

// The pasted links as runs of the same group, in order, for opening.
function pastedSections({ links, groupNames }) {
  const sections = [];
  for (const { url, groupId } of links) {
    const last = sections[sections.length - 1];
    if (last && last.id === groupId) last.urls.push(url);
    else sections.push({ id: groupId, group: groupId !== NO_GROUP, title: groupNames[groupId], urls: [url] });
  }
  return sections.map(({ group, title, urls }) => ({ group, title, urls }));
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
  const message = keepingGroups()
    ? { type: "OPEN_URL_LIST", sections: pastedSections(parsed) }
    : { type: "OPEN_URL_LIST", urls, makeGroup: makeGroup.checked, groupTitle: groupName.value };
  chrome.runtime.sendMessage(message, (result) => {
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

// ---------- Preview: the pasted links as a clean list ----------
// Shows the links in the copy format (titles, style, group heading), with
// duplicates and suspicious links removed. Your pasted text stays as it was:
// Edit brings it back, and Open always uses it.

const preview = document.getElementById("preview");
const previewToggle = document.getElementById("preview-toggle");
const previewCopy = document.getElementById("preview-copy");
let previewing = false;

function renderPreview() {
  const parsed = parseUrlList(list.value);
  const options = { withTitles: titlesBox.checked, style: titleStyle.value, eol: "\n" };
  // Groups shown as they will open: all of them, the one named in the box, or none.
  const formatted = keepingGroups()
    ? formatTabsByGroup(parsed.links, { ...options, groupNames: parsed.groupNames })
    : formatTabList(parsed.links, { ...options, groupName: makeGroup.checked ? groupName.value : "" });
  if (!formatted) {
    status.textContent = `No http or https links found.${leftOutNote(parsed)}`;
    return false;
  }
  preview.value = formatted.text;
  status.textContent = `${plural(formatted.count, "link")}${titlesBox.checked ? " with titles" : ""}.${leftOutNote(parsed)}`;
  return true;
}

function setPreviewing(on) {
  previewing = on;
  preview.style.height = on ? `${list.offsetHeight}px` : "";
  list.hidden = on;
  preview.hidden = !on;
  previewCopy.hidden = !on;
  previewToggle.textContent = on ? "Edit" : "Preview";
  if (!on) list.focus();
}

previewToggle.addEventListener("click", () => {
  if (previewing) setPreviewing(false);
  else if (renderPreview()) setPreviewing(true);
});

// Changing the copy format or group updates the preview.
for (const el of [titlesBox, titleStyle, makeGroup, keepGroups]) {
  el.addEventListener("change", () => { if (previewing) renderPreview(); });
}
groupName.addEventListener("input", () => { if (previewing) renderPreview(); });

previewCopy.addEventListener("click", async () => {
  const { eol } = await chrome.storage.sync.get("eol");
  const crlf = eol === "crlf" || (eol !== "lf" && (await chrome.runtime.getPlatformInfo()).os === "win");
  try {
    await navigator.clipboard.writeText(crlf ? preview.value.replace(/\n/g, "\r\n") : preview.value);
    status.textContent = "Copied the list.";
  } catch (error) {
    status.textContent = `Could not copy: ${error.message}`;
  }
});

// ---------- Copying ----------

// The copy button says what it will copy: the selected tabs, the group the
// current tab is in, or just this tab. With both buttons shown, a line above
// them says it instead.
const shorten = (text, max = 28) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

chrome.runtime.sendMessage({ type: "DESCRIBE_TARGET" }, (target) => {
  if (chrome.runtime.lastError || !target?.ok) return; // keep the general label
  const what = target.kind === "selection" ? `${target.count} selected tabs`
    : target.kind === "group"
      ? `group${target.groupName ? ` \u201C${shorten(target.groupName)}\u201D` : ""} (${plural(target.count, "tab")})`
      : "this tab";
  copyOne.textContent = `Copy ${what}`;
  const line = document.getElementById("copy-target");
  line.textContent = `Copies ${what}.`;
  line.hidden = !showBoth.checked;
  showBoth.addEventListener("change", () => { line.hidden = !showBoth.checked; });
});

// withTitles: true/false, or undefined to follow the "Include tab titles" box.
function copy(withTitles) {
  const titled = withTitles ?? titlesBox.checked;
  chrome.runtime.sendMessage({ type: "COPY_ACTIVE_SELECTION", withTitles }, (result) => {
    if (chrome.runtime.lastError) {
      status.textContent = chrome.runtime.lastError.message;
    } else if (result?.ok) {
      status.textContent = `Copied ${plural(result.count, "URL")}${titled ? " with titles" : ""}.`;
      if (result.groupLeftOut) status.textContent += " Turn on Include tab titles (in Copy options) to include the group name.";
    } else {
      status.textContent = result?.error || "Could not copy URLs.";
    }
  });
}

copyOne.addEventListener("click", () => copy());
document.getElementById("copy-urls").addEventListener("click", () => copy(false));
document.getElementById("copy-titles").addEventListener("click", () => copy(true));
