// Run with: node --test   (Node 18+, no dependencies)
const test = require("node:test");
const assert = require("node:assert/strict");
const { formatTab, formatTabList, trimUrl, parseUrlList, groupHeading } = require("../links.js");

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
