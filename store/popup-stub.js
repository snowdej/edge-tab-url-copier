// Minimal stand-in for the extension APIs so popup.js runs outside the browser
// when rendering store screenshots. Not shipped in the extension zip.
window.chrome = {
  storage: { sync: { get: async () => ({}), set: async () => {}, remove: async () => {} } },
  commands: { getAll: async () => [
    { name: "copy-urls", shortcut: "Alt+Shift+C" },
    { name: "copy-with-titles", shortcut: "Alt+Shift+T" },
    { name: "copy-urls-only", shortcut: "" }
  ] },
  runtime: {
    lastError: null,
    sendMessage: (msg, cb) => cb && cb(msg.type === "DESCRIBE_TARGET"
      ? { ok: true, kind: "group", count: 3, groupName: "Research" }
      : { ok: true, count: 3 })
  }
};
