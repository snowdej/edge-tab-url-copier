// Fills in the user's current shortcut keys and the right shortcuts address.
chrome.commands.getAll().then((commands) => {
  for (const cell of document.querySelectorAll("[data-command]")) {
    const key = commands.find((c) => c.name === cell.dataset.command)?.shortcut;
    if (key) {
      const kbd = document.createElement("kbd");
      kbd.textContent = key;
      cell.append(kbd);
    } else {
      cell.textContent = "not set";
    }
  }
});

if (!navigator.userAgent.includes("Edg/")) {
  document.getElementById("shortcuts-page").textContent = "chrome://extensions/shortcuts";
}
