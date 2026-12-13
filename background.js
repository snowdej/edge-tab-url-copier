// Edge/Chrome run this as a service worker and load links.js here. Firefox runs
// it as a background script, and its manifest lists links.js before this file.
if (typeof importScripts === "function") importScripts("links.js");

const MENU_ID = "copy-tab-group-or-selection";
const MENU_URLS_ID = "copy-urls-only";
const MENU_TITLES_ID = "copy-urls-with-titles";

// ---------- Settings ----------

async function lineEnding() {
  const { eol } = await chrome.storage.sync.get("eol");
  if (eol === "crlf") return "\r\n";
  if (eol === "lf") return "\n";
  // No saved choice yet: match the operating system.
  const { os } = await chrome.runtime.getPlatformInfo();
  return os === "win" ? "\r\n" : "\n";
}

async function titleSettings() {
  const { titles, titleStyle } = await chrome.storage.sync.get(["titles", "titleStyle"]);
  return { titles: titles === true, style: titleStyle === "markdown" ? "markdown" : "heading" };
}

// ---------- Badge feedback ----------

let badgeTimer;
async function flashBadge(text, color, ms) {
  clearTimeout(badgeTimer);
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  // The service worker stays alive well past this delay after an event.
  badgeTimer = setTimeout(() => chrome.action.setBadgeText({ text: "" }), ms);
}

// ---------- Choosing tabs ----------

// Returns the tabs to copy, and which rule picked them (kind: "selection",
// "group" or "tab"). Each tab's groupId says which group it is in.
async function tabsForTarget(targetTab) {
  const windowTabs = await chrome.tabs.query({ windowId: targetTab.windowId });
  const highlighted = windowTabs.filter((tab) => tab.highlighted);
  // A selection counts only if it includes the tab acted on: right-clicking a
  // tab outside the selection copies that tab (or its group), not the selection.
  if (highlighted.length > 1 && highlighted.some((tab) => tab.id === targetTab.id)) {
    return { tabs: highlighted, kind: "selection" };
  }

  if (targetTab.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE) {
    const tabs = await chrome.tabs.query({ groupId: targetTab.groupId, windowId: targetTab.windowId });
    return { tabs, kind: "group" };
  }
  return { tabs: [targetTab], kind: "tab" };
}

async function activeTabsToCopy() {
  const active = (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  if (!active) throw new Error("No active tab found.");
  return tabsForTarget(active);
}

const inAGroup = (id) => id !== undefined && id !== chrome.tabGroups.TAB_GROUP_ID_NONE;

// Names of the groups the tabs are in, by group id ("" for a group with no name).
async function groupNamesOf(tabs) {
  const names = {};
  for (const id of new Set(tabs.map((tab) => tab.groupId).filter(inAGroup))) {
    names[id] = (await chrome.tabGroups.get(id).catch(() => null))?.title || "";
  }
  return names;
}

// What a copy would take right now, for the popup's button label.
async function describeTarget() {
  const { tabs, kind } = await activeTabsToCopy();
  const names = Object.values(await groupNamesOf(tabs));
  return { kind, count: tabs.length, groupName: kind === "group" ? names[0] : undefined };
}

// ---------- Clipboard ----------

async function writeClipboard(text) {
  // Firefox: background scripts can write to the clipboard directly.
  if (!chrome.offscreen) {
    await navigator.clipboard.writeText(text);
    return;
  }
  // Edge/Chrome: service workers have no clipboard, so a short-lived
  // offscreen document does the write.
  await chrome.offscreen.createDocument({
    url: "clipboard.html",
    reasons: ["CLIPBOARD"],
    justification: "Copy tab URLs after the user clicks a copy command."
  });
  try {
    const result = await chrome.runtime.sendMessage({ target: "offscreen", type: "COPY_URLS", text });
    if (!result?.ok) throw new Error(result?.error || "Clipboard copy failed.");
  } finally {
    await chrome.offscreen.closeDocument().catch(() => {});
  }
}

// Copies run one at a time, so only one offscreen document ever exists.
let copyQueue = Promise.resolve();

// withTitles: true/false, or undefined to use the saved setting.
function copyTabs({ tabs }, withTitles) {
  const run = async () => {
    const eol = await lineEnding();
    const settings = await titleSettings();
    const titles = withTitles ?? settings.titles;
    // The name of every group the tabs are in (a whole group, part of one, or
    // a selection across several). Names are only written with titles.
    const groupNames = await groupNamesOf(tabs);
    // Tab url, pendingUrl and title are only visible with the "tabs" permission,
    // which is why the extension requests it. Only these fields are used.
    const copied = tabs.map((tab) => ({ url: tab.url, pendingUrl: tab.pendingUrl, title: tab.title, groupId: tab.groupId }));
    const result = formatTabsByGroup(copied, { withTitles: titles, style: settings.style, eol, groupNames });
    if (!result) throw new Error("No copyable URLs found.");
    await writeClipboard(result.text);
    await flashBadge("OK", "#16803c", 1600);
    // A URLs-only copy leaves group names out; the popup says so.
    const groupLeftOut = !titles && Object.values(groupNames).some(Boolean);
    return { count: result.count, groupLeftOut };
  };
  const result = copyQueue.then(run, run);
  copyQueue = result.catch(() => {});
  return result;
}

async function copyWithBadgeOnError(getTabs, withTitles) {
  try {
    await copyTabs(await getTabs(), withTitles);
  } catch (error) {
    console.error("Could not copy tab URLs:", error);
    await flashBadge("!", "#b42318", 2600);
  }
}

// ---------- Opening pasted URLs ----------

// sections: [{ urls, group, title }], opened in order. Each section with
// group: true becomes a tab group named title; the others stay out of groups.
async function openUrls(sections) {
  if (!Array.isArray(sections)) throw new Error("No URLs to open.");
  const safeSections = sections.map((section) => ({
    group: section?.group === true,
    title: (typeof section?.title === "string" ? section.title : "").trim() || "Pasted links",
    urls: (Array.isArray(section?.urls) ? section.urls : []).map((value) => {
      const url = new URL(value);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error(`Only http and https URLs are allowed: ${value}`);
      }
      return url.href;
    })
  })).filter((section) => section.urls.length);
  const total = safeSections.reduce((sum, section) => sum + section.urls.length, 0);
  if (!total) throw new Error("No URLs to open.");

  const activeTab = (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];
  const windowId = activeTab?.windowId;
  let index;
  if (activeTab) {
    // Open after the current tab — or after its whole group, so the new tabs
    // don't land inside (or get pushed in front of) an existing group.
    index = activeTab.index + 1;
    if (activeTab.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE) {
      const groupTabs = await chrome.tabs.query({ groupId: activeTab.groupId });
      index = Math.max(...groupTabs.map((tab) => tab.index)) + 1;
    }
  }
  let count = 0;
  let failure;
  let firstTabId;

  // Keep the popup alive while tabs are created; activate the first one only at the end.
  for (const section of safeSections) {
    const tabIds = [];
    for (const url of section.urls) {
      const options = { url, active: false };
      if (windowId !== undefined) options.windowId = windowId;
      if (index !== undefined) options.index = index++;
      try {
        tabIds.push((await chrome.tabs.create(options)).id);
      } catch (error) {
        failure = `Stopped at ${url}: ${error.message}`;
        break;
      }
    }
    // Tidy up whatever did open, even after a failure.
    if (tabIds.length) {
      if (section.group) {
        const groupId = await chrome.tabs.group({ tabIds, ...(windowId !== undefined && { createProperties: { windowId } }) });
        await chrome.tabGroups.update(groupId, { title: section.title });
      } else {
        // Explicitly keep pasted tabs out of any group Edge may have inherited.
        await chrome.tabs.ungroup(tabIds);
      }
      firstTabId ??= tabIds[0];
      count += tabIds.length;
    }
    if (failure) break;
  }
  if (firstTabId !== undefined) await chrome.tabs.update(firstTabId, { active: true });

  return { count, total, failure };
}

// ---------- Wiring ----------

// One menu item that follows the "titles" setting, or two explicit ones.
// (With two or more items the browser puts them in a submenu; it can't be avoided.)
async function buildMenus() {
  const { menuMode, titles } = await chrome.storage.sync.get(["menuMode", "titles"]);
  await chrome.contextMenus.removeAll();
  if (menuMode === "both") {
    chrome.contextMenus.create({
      id: MENU_URLS_ID,
      title: "Copy tab URLs",
      contexts: ["tab"]
    });
    chrome.contextMenus.create({
      id: MENU_TITLES_ID,
      title: "Copy tab URLs with titles",
      contexts: ["tab"]
    });
  } else {
    // The label says what the single item will do.
    chrome.contextMenus.create({
      id: MENU_ID,
      title: titles === true
        ? "Copy tab URLs with titles"
        : "Copy tab URLs",
      contexts: ["tab"]
    });
  }
}

// Rebuilds run one at a time, so quick toggling can't create duplicate ids.
let menuQueue = Promise.resolve();
function rebuildMenus() {
  menuQueue = menuQueue.then(buildMenus).catch((error) => console.error("Menu rebuild failed:", error));
}

chrome.runtime.onInstalled.addListener(rebuildMenus);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && ("menuMode" in changes || "titles" in changes)) rebuildMenus();
});

const MENU_TITLE_CHOICE = {
  [MENU_ID]: undefined, // follow the setting
  [MENU_URLS_ID]: false,
  [MENU_TITLES_ID]: true
};

chrome.contextMenus.onClicked.addListener((info, clickedTab) => {
  if (!(info.menuItemId in MENU_TITLE_CHOICE) || !clickedTab) return;
  copyWithBadgeOnError(() => tabsForTarget(clickedTab), MENU_TITLE_CHOICE[info.menuItemId]);
});

const COMMAND_TITLE_CHOICE = {
  "copy-urls": undefined, // follow the setting
  "copy-urls-only": false,
  "copy-with-titles": true
};

chrome.commands.onCommand.addListener((command) => {
  if (command in COMMAND_TITLE_CHOICE) {
    copyWithBadgeOnError(activeTabsToCopy, COMMAND_TITLE_CHOICE[command]);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Only accept messages from this extension's own pages.
  if (sender.id !== chrome.runtime.id || message?.target === "offscreen") return;

  if (message?.type === "COPY_ACTIVE_SELECTION") {
    const withTitles = typeof message.withTitles === "boolean" ? message.withTitles : undefined;
    activeTabsToCopy()
      .then((tabs) => copyTabs(tabs, withTitles))
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message?.type === "DESCRIBE_TARGET") {
    describeTarget()
      .then((target) => sendResponse({ ok: true, ...target }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  if (message?.type === "OPEN_URL_LIST") {
    // Either sections (a list with several groups) or one list of urls.
    const sections = Array.isArray(message.sections)
      ? message.sections
      : [{ urls: message.urls, group: message.makeGroup === true, title: message.groupTitle }];
    openUrls(sections)
      .then((result) => sendResponse({ ok: !result.failure, ...result }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }
});
