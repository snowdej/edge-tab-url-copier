# Group & Selected Tab URL Copier

A small extension for Microsoft Edge, Google Chrome and Firefox (Manifest V3) for moving lists of tab URLs in and out of the browser.

- **Copy** the URLs of your selected tabs, or of a whole tab group, to the clipboard.
- **Open** a pasted list of URLs as tabs, optionally in a new named tab group.

No network requests, no tracking, no data stored except your copy preferences.

## Usage

### Copying URLs

Use any of these three ways to copy:

- **Toolbar popup:** click the copy button. Its label says what it will copy, for example **Copy group “Research” (5 tabs)**, **Copy 3 selected tabs** or **Copy this tab**.
- **Keyboard:** press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> (follows **Include tab titles**), or <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>T</kbd> to always copy with titles. A third command, **URLs only**, has no key by default. Set or change keys at `edge://extensions/shortcuts` (or `chrome://extensions/shortcuts`; in Firefox, `about:addons` → gear menu → **Manage Extension Shortcuts**); a key another extension already uses starts unset.
- **Tab right-click menu:** choose **Copy tab URLs** (it reads **Copy tab URLs with titles** when **Include tab titles** is ticked).

The extension picks which tabs to copy in this order:

1. If several tabs are highlighted (Ctrl/Shift-click), it copies those.
2. Otherwise, if the tab is in a group, it copies the whole group.
3. Otherwise, it copies just that tab.

URLs are copied one per line. Tick **Include tab titles** to add each tab's title, in one of two styles:

```text
# Claude is awesome
https://youtube.com/watch?v=asdf9asfasd

# Another tab
https://example.com/article
```

```text
- [Claude is awesome](https://youtube.com/watch?v=asdf9asfasd)
- [Another tab](https://example.com/article)
```

`# Title` entries are separated by a blank line. Markdown entries form a bulleted list, so Markdown apps show one link per line. When you copy a tab group (or some of its tabs) with titles, the list starts with a `## Group name` line and a blank line. Tabs selected across several groups get one `## Name` section per group, with tabs in no group first.

Tick **Show both copy buttons** to get **Copy URLs** and **Copy with titles** side by side in the popup.

**Right-click menu** offers two layouts:

- **One item** (default): a single click that follows **Include tab titles**. Its label shows which it will do.
- **Two items**: **URLs** and **with titles**. The browser groups two or more items from one extension into a submenu, so these appear under the extension's name.

For both actions without the submenu, keep one menu item and use the shortcuts.

The popup lets you choose Windows (CRLF) or Unix (LF) line endings. The default matches your operating system. The toolbar badge briefly shows **OK** on success or **!** on failure.

### Opening URLs

1. Click the toolbar icon and paste a list of URLs, or any text with links in it, such as an email or a whole chat. `# Title` lines are ignored, and links are picked out of Markdown, emails or whole chats (emoji, formatting marks and punctuation next to a link are left off), so a list copied with titles pastes straight back in. `www.` links work without `https://`. Each link opens once; duplicates, lines without a link, and disguised links like `https://bank.com@other.example` are skipped, and the popup says how many.
2. Optionally tick **Put these tabs in a new group** and name the group. If the list starts with `## Group name`, this is filled in for you. A list copied across several groups (one `## Name` section each) shows an extra **Keep the groups from the list** tick box (on by default): each section opens as its own named group. Untick it to use the single-group option as usual.
3. Click **Open pasted URLs**.

**Preview** shows the links as a clean list in your copy format (titles, style and group heading as set in the copy options), without duplicates, suspicious links or the text around them, with a **Copy this list** button. Titles are kept when the pasted text had them (`# Title` lines or Markdown links). Your pasted text is not changed; **Edit** brings it back.

Only `http` and `https` links are accepted. If you paste more than 20 URLs, the button asks you to confirm. Tabs open next to the current tab, or after its whole group if it's in one.

## Install

**Edge or Chrome, from source (developer mode):**

1. Open `edge://extensions` (or `chrome://extensions`) and turn on **Developer mode**.
2. Click **Load unpacked** and select this folder.
3. Optionally pin the extension to the toolbar.

**Firefox 140 or later, for testing:**

1. Run `pwsh -File storeuild.ps1` to make `dist	ab-url-copier-firefox-<version>.zip` (Firefox needs its own manifest, which the build generates).
2. Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and pick that zip.
3. It stays installed until Firefox restarts.

Firefox differences: the background runs as a script instead of a service worker, and the clipboard is written directly, so the `offscreen` permission and `clipboard.html` are not used.

## Permissions

| Permission | Why |
|---|---|
| `tabs`, `tabGroups` | Read the URLs of the tabs you choose to copy; open and group pasted URLs. |
| `contextMenus` | Add the right-click tab command. |
| `clipboardWrite`, `offscreen` | Write to the clipboard, only when you trigger a copy. The clipboard is never read. |
| `storage` | Remember your copy preferences (line endings, titles). |

The browser describes the `tabs` permission as "read your browsing history". The extension only reads the URLs of tabs you ask it to copy, at the moment you ask. See [PRIVACY.md](PRIVACY.md).

## Development

The copy formats and paste parsing live in `links.js`, shared by the background worker, the popup and the tests. Run the tests with Node.js 18 or newer (no install step):

```powershell
node --test
```

GitHub Actions runs them on every push, and `storeuild.ps1` runs them before it builds anything.

## Packaging for the Edge Add-ons store / Chrome Web Store

`pwsh -File storeuild.ps1` runs the tests, then builds the zip, the screenshot and the promo tiles into `dist\`. Listing text and dashboard answers are in [store/listing.md](store/listing.md).

To zip by hand instead (the same zip works for both stores):

```powershell
Compress-Archive -Force -DestinationPath ..\tab-url-copier-1.7.0.zip -Path manifest.json,background.js,popup.html,popup.js,clipboard.html,clipboard.js,help.html,help.js,links.js,icons
```

## License

The code is [MIT](LICENSE) licensed: you're welcome to fork it, learn from it and build on it.

### Name, icon and official versions

The MIT licence covers the code only. The name **Group & Selected Tab URL Copier**, the name **Tab URL Copier** and the icon are not licensed for reuse. If you publish a fork, give it its own name and icon, and don't present it as this extension or as coming from its author.

The official versions are published by **snowdej**, are always free, and are linked from this repository.

- Microsoft Edge: [Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/group-selected-tab-url-/dmjoipnlcagcfakhaodcokngeelbpcdc)
- Google Chrome: [Chrome Web Store](https://chromewebstore.google.com/detail/group-selected-tab-url-co/bialcjdhaebhfcdmhjeieokaalpbbnea)
- Firefox: in review

Any copy that charges money, asks for extra permissions, or uses this name or icon from another publisher is not from me. Please report it using the store's **Report abuse** option, and [open an issue](https://github.com/snowdej/edge-tab-url-copier/issues) so I know about it.
