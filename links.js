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

// Strip punctuation that ends a sentence rather than the URL, and a closing
// bracket that has no opening partner inside the URL.
function trimUrl(text) {
  let url = text.replace(/[.,;:!?'"*>]+$/, "");
  while (/[)\]]$/.test(url)) {
    const close = url.slice(-1);
    const open = close === ")" ? "(" : "[";
    if (url.split(open).length >= url.split(close).length) break;
    url = url.slice(0, -1);
  }
  return url;
}

const pastedLines = (text) => text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

// Reads URLs from any line: a bare URL, a Markdown link, or text with a URL in it.
// Lines starting with # (titles, group names) are ignored; lines without a URL
// are counted as skipped.
function parseUrlList(text) {
  const urls = [];
  let skipped = 0;
  for (const line of pastedLines(text)) {
    if (line.startsWith("#")) continue;
    const found = line.match(/https?:\/\/[^\s<>"]+/gi);
    if (!found) {
      skipped++;
      continue;
    }
    for (const candidate of found) {
      try {
        urls.push(new URL(trimUrl(candidate)).href);
      } catch {
        skipped++;
      }
    }
  }
  return { urls, skipped };
}

// The name from a "## Group name" line, if the pasted list has one.
function groupHeading(text) {
  const line = pastedLines(text).find((l) => l.startsWith("## "));
  return line ? line.slice(3).trim() || null : null;
}

if (typeof module !== "undefined") {
  module.exports = { oneLine, formatTab, formatTabList, trimUrl, parseUrlList, groupHeading };
}
