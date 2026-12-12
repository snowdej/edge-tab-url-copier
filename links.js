// Formatting copied tabs and reading pasted lists. Shared by the background
// service worker (importScripts), the popup (<script>) and the tests (require).

const oneLine = (text) => (text || "").replace(/\s+/g, " ").trim();

// One entry per tab: the bare URL, a "# Title" line above it, or a Markdown
// list item (a list, so Markdown apps show one link per line).
function formatTab(tab, withTitles, style, eol) {
  // A tab that is still loading has an empty url; its address is in pendingUrl.
  const url = tab.url || tab.pendingUrl;
  if (!url) return null;
  if (!withTitles) return url;
  // A loading tab's title is often just its URL; that adds nothing.
  const rawTitle = oneLine(tab.title);
  const title = rawTitle === url ? "" : rawTitle;
  if (style === "markdown") {
    if (!title) return `- <${url}>`;
    const text = title.replace(/[[\]\\]/g, "\\$&");
    const href = url.replace(/\(/g, "%28").replace(/\)/g, "%29");
    return `- [${text}](${href})`;
  }
  return title ? `# ${title}${eol}${url}` : url;
}

// The whole clipboard text. Returns null when no tab has a URL.
function formatTabList(tabs, { withTitles, style, eol, groupName }) {
  const entries = tabs.map((tab) => formatTab(tab, withTitles, style, eol)).filter(Boolean);
  if (!entries.length) return null;
  // "# Title" entries are two lines each, so a blank line separates them.
  let text = entries.join(withTitles && style !== "markdown" ? eol + eol : eol);
  // A whole group copied with titles starts with "## Group name", which the
  // paste box reads back as the name for a new group.
  const name = oneLine(groupName);
  if (withTitles && name) text = `## ${name}${eol}${eol}${text}`;
  return { text, count: entries.length };
}

// Punctuation that ends a sentence or a chat format (*bold*, _italic_,
// ~strike~, quotes, ellipsis) rather than the URL.
const TRAILING = /[.,;:!?'"*_~>…”’»›。、，！？]+$/;

// Strip trailing punctuation, and a closing bracket that has no opening
// partner inside the URL, until neither applies.
function trimUrl(text) {
  let url = text;
  for (;;) {
    const before = url;
    url = url.replace(TRAILING, "");
    if (/[)\]]$/.test(url)) {
      const close = url.slice(-1);
      const open = close === ")" ? "(" : "[";
      if (url.split(open).length < url.split(close).length) url = url.slice(0, -1);
    }
    if (url === before) return url;
  }
}

// A URL candidate starts at http(s):// or www. and stops at whitespace, quotes,
// angle brackets, emoji and invisible formatting characters (chat apps put
// direction marks and zero-width characters right next to links).
const URL_PATTERN =
  /(?:https?:\/\/|\bwww\.)[^\s<>"`​-‏‪-‮⁠-⁤﻿️\p{Extended_Pictographic}]+/giu;

// Title and group lines this extension writes: "# Title", "## Group".
// A chat message like "#holiday https://…" is not one of them.
const isHeadingLine = (line) => /^#{1,6}(\s|$)/.test(line);

const pastedLines = (text) => text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

// Reads URLs from any text: plain lists, Markdown, chats, emails. Returns the
// URLs to open (each once, in order) and what was left out:
//   skipped     lines with no usable link
//   duplicates  links already in the list
//   suspicious  links with a user name before the site (https://bank.com@evil.example
//               opens evil.example), which real links almost never have
function parseUrlList(text) {
  const urls = [];
  const seen = new Set();
  let skipped = 0;
  let duplicates = 0;
  let suspicious = 0;
  for (const line of pastedLines(text)) {
    if (isHeadingLine(line)) continue;
    const found = line.match(URL_PATTERN);
    if (!found) {
      skipped++;
      continue;
    }
    for (const candidate of found) {
      let trimmed = trimUrl(candidate);
      if (/^www\./i.test(trimmed)) trimmed = `https://${trimmed}`;
      let url;
      try {
        url = new URL(trimmed);
      } catch {
        skipped++;
        continue;
      }
      if (url.username || url.password) {
        suspicious++;
      } else if (seen.has(url.href)) {
        duplicates++;
      } else {
        seen.add(url.href);
        urls.push(url.href);
      }
    }
  }
  return { urls, skipped, duplicates, suspicious };
}

// The name from a "## Group name" line, if the pasted list has one.
function groupHeading(text) {
  const line = pastedLines(text).find((l) => l.startsWith("## "));
  return line ? line.slice(3).trim() || null : null;
}

if (typeof module !== "undefined") {
  module.exports = { oneLine, formatTab, formatTabList, trimUrl, parseUrlList, groupHeading };
}
