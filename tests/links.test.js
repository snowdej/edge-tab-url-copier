// Run with: node --test   (Node 18+, no dependencies)
const test = require("node:test");
const assert = require("node:assert/strict");
const { formatTab, formatTabList, formatTabsByGroup, trimUrl, parseUrlList, groupHeading } = require("../links.js");

const EOL = "\r\n";
const yt = { title: "Claude is awesome watch", url: "https://youtube.com/watch?v=asdf9asfasd" };
const wiki = { title: "Foo (disambiguation)", url: "https://en.wikipedia.org/wiki/Foo_(bar)" };
const loading = { title: "https://example.net/x", url: "", pendingUrl: "https://example.net/x" };

// ---------- Copy formats ----------

test("URLs only: one per line, no titles", () => {
  const { text, count } = formatTabList([yt, wiki], { withTitles: false, style: "heading", eol: EOL });
  assert.equal(text, `${yt.url}${EOL}${wiki.url}`);
  assert.equal(count, 2);
});

test("URLs only ignores the group name", () => {
  const { text } = formatTabList([yt], { withTitles: false, style: "heading", eol: EOL, groupName: "Research" });
  assert.equal(text, yt.url);
});

test("# Title style: title above URL, blank line between tabs", () => {
  const { text } = formatTabList([yt, wiki], { withTitles: true, style: "heading", eol: "\n" });
  assert.equal(text, [
    "# Claude is awesome watch", yt.url, "",
    "# Foo (disambiguation)", wiki.url
  ].join("\n"));
});

test("Markdown style: bulleted list, brackets escaped, parentheses encoded", () => {
  const tab = { title: "Video [HD] \\ live", url: wiki.url };
  assert.equal(
    formatTab(tab, true, "markdown", EOL),
    "- [Video \\[HD\\] \\\\ live](https://en.wikipedia.org/wiki/Foo_%28bar%29)"
  );
  const { text } = formatTabList([yt, wiki], { withTitles: true, style: "markdown", eol: "\n" });
  assert.equal(text.split("\n").length, 2);
});

test("group heading comes first, followed by a blank line", () => {
  const { text, count } = formatTabList([yt], { withTitles: true, style: "heading", eol: "\n", groupName: " Research  notes " });
  assert.ok(text.startsWith("## Research notes\n\n# Claude"));
  assert.equal(count, 1, "the heading is not counted as a tab");
});

test("loading tab: uses pendingUrl, skips a title that is just the URL", () => {
  assert.equal(formatTab(loading, true, "heading", EOL), loading.pendingUrl);
  assert.equal(formatTab(loading, true, "markdown", EOL), `- <${loading.pendingUrl}>`);
});

test("multi-line titles are flattened", () => {
  const tab = { title: "Line one\n\tline two", url: "https://a.example/" };
  assert.equal(formatTab(tab, true, "heading", "\n"), "# Line one line two\nhttps://a.example/");
});

test("tabs without any URL are dropped; none at all returns null", () => {
  const none = { title: "New tab", url: "" };
  assert.equal(formatTabList([none], { withTitles: true, style: "heading", eol: EOL }), null);
  assert.equal(formatTabList([none, yt], { withTitles: false, style: "heading", eol: EOL }).count, 1);
});

// ---------- Pasting ----------

test("ignores # lines and blank lines", () => {
  const { urls, skipped } = parseUrlList("# Title\r\n\r\nhttps://a.example/\r\n## Group\r\n");
  assert.deepEqual(urls, ["https://a.example/"]);
  assert.equal(skipped, 0);
});

test("finds URLs in Markdown links, angle brackets and prose", () => {
  const { urls } = parseUrlList([
    "- [Title](https://a.example/one)",
    "- <https://a.example/two>",
    "Watch this: https://a.example/three, it's good.",
    "(see https://a.example/four)"
  ].join("\n"));
  assert.deepEqual(urls, [
    "https://a.example/one", "https://a.example/two",
    "https://a.example/three", "https://a.example/four"
  ]);
});

test("keeps balanced parentheses that belong to the URL", () => {
  assert.equal(trimUrl("https://en.wikipedia.org/wiki/Foo_(bar)"), "https://en.wikipedia.org/wiki/Foo_(bar)");
  assert.equal(trimUrl("https://en.wikipedia.org/wiki/Foo_(bar))."), "https://en.wikipedia.org/wiki/Foo_(bar)");
});

test("counts lines with no URL and ignores non-web schemes", () => {
  const { urls, skipped } = parseUrlList("just notes\nexample.com\nftp://x.example/\nhttps://ok.example/");
  assert.deepEqual(urls, ["https://ok.example/"]);
  assert.equal(skipped, 3);
});

test("reads the group name from a ## line", () => {
  assert.equal(groupHeading("## Research\n\n# T\nhttps://a.example/"), "Research");
  assert.equal(groupHeading("# Only a title\nhttps://a.example/"), null);
  assert.equal(groupHeading("##   \nhttps://a.example/"), null);
});

// ---------- Chat text (WhatsApp, Teams, Slack exports) ----------

test("emoji and invisible characters next to a link are not part of it", () => {
  const { urls } = parseUrlList([
    "[12/12/2026, 09:14] Sam: look https://example.com/post👍",
    "[12/12/2026, 09:15] Jo: \u200Ehttps://example.com/two\u200E",
    "nice!https://example.com/three\u200B and more",
    "https://example.com/four❤️"
  ].join("\n"));
  assert.deepEqual(urls, [
    "https://example.com/post", "https://example.com/two",
    "https://example.com/three", "https://example.com/four"
  ]);
});

test("chat formatting and quotes around a link are stripped", () => {
  const { urls } = parseUrlList([
    "_https://example.com/italic_",
    "*https://example.com/bold*",
    "~https://example.com/strike~",
    "\u201Chttps://example.com/quoted\u201D",
    "see https://example.com/more…",
    "(link: https://example.com/x).",
    "https://example.com/snake_case_path"
  ].join("\n"));
  assert.deepEqual(urls, [
    "https://example.com/italic", "https://example.com/bold",
    "https://example.com/strike", "https://example.com/quoted",
    "https://example.com/more", "https://example.com/x",
    "https://example.com/snake_case_path"
  ]);
});

test("hashtag messages keep their links; # Title lines are still ignored", () => {
  const { urls } = parseUrlList("#holiday https://example.com/beach\n# Title https://example.com/no\n#\n##");
  assert.deepEqual(urls, ["https://example.com/beach"]);
});

test("duplicates open once and are counted", () => {
  const { urls, duplicates } = parseUrlList(
    "https://example.com/a\nagain https://example.com/a\nhttps://EXAMPLE.com/a\nhttps://example.com/b"
  );
  assert.deepEqual(urls, ["https://example.com/a", "https://example.com/b"]);
  assert.equal(duplicates, 2);
});

test("www. links without a scheme open as https", () => {
  const { urls, skipped } = parseUrlList("try www.example.com/page, or WWW.Example.org\nreport.pdf and example.com");
  assert.deepEqual(urls, ["https://www.example.com/page", "https://www.example.org/"]);
  assert.equal(skipped, 1, "bare example.com is not treated as a link");
});

test("links with a user name before the site are skipped as suspicious", () => {
  const { urls, suspicious } = parseUrlList(
    "https://bank.example@evil.example/login\nhttps://user:pw@example.com/\nhttps://example.com/ok"
  );
  assert.deepEqual(urls, ["https://example.com/ok"]);
  assert.equal(suspicious, 2);
});

test("only web links open, however they are disguised", () => {
  const { urls } = parseUrlList("javascript:alert(1)\ndata:text/html,hi\nfile:///C:/x\nhttps://ok.example/");
  assert.deepEqual(urls, ["https://ok.example/"]);
});

// ---------- Titles found in pasted text (for the preview) ----------

test("titles come from # lines and Markdown links; chat links have none", () => {
  const { links } = parseUrlList([
    "## Research",
    "# First page",
    "https://a.example/1",
    "",
    "- [Second \\[draft\\]](https://a.example/2)",
    "Sam: see https://a.example/3",
    "# Orphan title",
    "no link here",
    "https://a.example/4"
  ].join("\n"));
  assert.deepEqual(links.map(({ url, title }) => ({ url, title })), [
    { url: "https://a.example/1", title: "First page" },
    { url: "https://a.example/2", title: "Second [draft]" },
    { url: "https://a.example/3", title: "" },
    { url: "https://a.example/4", title: "" }
  ]);
});

test("a # line does not title a line with several links", () => {
  const { links } = parseUrlList("# Two links\nhttps://a.example/1 https://a.example/2");
  assert.deepEqual(links.map((l) => l.title), ["", ""]);
});

test("preview of a chat: clean list in the copy format, pastes back the same", () => {
  const chat = [
    "[12/12/2026, 09:14] Sam: look https://example.com/post👍",
    "[12/12/2026, 09:15] Jo: same as https://example.com/post",
    "[12/12/2026, 09:16] Jo: lol",
    "[12/12/2026, 09:17] Sam: www.example.org/docs."
  ].join("\n");
  const parsed = parseUrlList(chat);
  const { text } = formatTabList(parsed.links, { withTitles: true, style: "markdown", eol: "\n", groupName: "Chat" });
  assert.equal(text, "## Chat\n\n- <https://example.com/post>\n- <https://www.example.org/docs>");
  assert.deepEqual(parseUrlList(text).urls, parsed.urls);
  const plain = formatTabList(parsed.links, { withTitles: false, style: "heading", eol: "\n" }).text;
  assert.equal(plain, "https://example.com/post\nhttps://www.example.org/docs");
});

test("copy, paste, preview: titles survive in either style", () => {
  for (const style of ["heading", "markdown"]) {
    const copied = formatTabList([yt, wiki], { withTitles: true, style, eol: "\n" }).text;
    const again = formatTabList(parseUrlList(copied).links, { withTitles: true, style, eol: "\n" }).text;
    assert.equal(again, copied, style);
  }
});

// ---------- Several groups ----------

const inA1 = { ...yt, groupId: 7 };
const inA2 = { title: "Docs", url: "https://a.example/docs", groupId: 7 };
const inB = { ...wiki, groupId: 9 };
const loose = { title: "Loose", url: "https://loose.example/", groupId: -1 };

test("a selection across groups copies one ## section per group, loose tabs first", () => {
  const { text, count } = formatTabsByGroup([inA1, inB, loose, inA2], {
    withTitles: true, style: "heading", eol: "\n", groupNames: { 7: "Alpha", 9: "" }
  });
  assert.equal(count, 4);
  assert.equal(text, [
    "# Loose", loose.url, "",
    "## Alpha", "", "# Claude is awesome watch", yt.url, "", "# Docs", inA2.url, "",
    "## Untitled group", "", "# Foo (disambiguation)", wiki.url
  ].join("\n"));
});

test("part of one group keeps the simple form; without titles there are no headings", () => {
  const one = formatTabsByGroup([inA1, inA2], { withTitles: true, style: "markdown", eol: "\n", groupNames: { 7: "Alpha" } });
  assert.ok(one.text.startsWith("## Alpha\n\n- [Claude"));
  const plain = formatTabsByGroup([inA1, inB, loose], { withTitles: false, style: "heading", eol: "\n", groupNames: { 7: "Alpha" } });
  assert.equal(plain.text, [yt.url, wiki.url, loose.url].join("\n"));
});

test("pasting a list with several groups gives each link its group", () => {
  const { links, groupNames } = parseUrlList(
    "https://x.example/0\n## Alpha\nhttps://x.example/1\n# T\nhttps://x.example/2\n## Beta\nhttps://x.example/3\n##\nhttps://x.example/4"
  );
  assert.deepEqual(groupNames, { 0: "Alpha", 1: "Beta" });
  assert.deepEqual(links.map((l) => l.groupId), [-1, 0, 0, 1, -1]);
  assert.equal(links[2].title, "T");
});

for (const style of ["heading", "markdown"]) {
  test(`groups survive copy, paste and copy again (${style})`, () => {
    const opts = { withTitles: true, style, eol: "\r\n" };
    const first = formatTabsByGroup([inA1, inB, loose, inA2], { ...opts, groupNames: { 7: "Alpha", 9: "Beta" } }).text;
    const pasted = parseUrlList(first);
    const again = formatTabsByGroup(pasted.links, { ...opts, groupNames: pasted.groupNames }).text;
    assert.equal(again, first);
  });
}

// ---------- Round trip ----------

for (const style of ["heading", "markdown"]) {
  test(`copy then paste returns the same tabs (${style})`, () => {
    const tabs = [yt, wiki, loading];
    const { text } = formatTabList(tabs, { withTitles: true, style, eol: EOL, groupName: "Research" });
    const { urls, skipped } = parseUrlList(text);
    assert.equal(skipped, 0);
    assert.equal(groupHeading(text), "Research");
    // Markdown encodes ( ) in URLs; decoding them gives back the originals.
    const decoded = urls.map((u) => u.replace(/%28/g, "(").replace(/%29/g, ")"));
    assert.deepEqual(decoded, tabs.map((t) => new URL(t.url || t.pendingUrl).href));
  });
}
