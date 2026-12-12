# Store listing text

Paste these into the Edge Add-ons Partner Center and the Chrome Web Store dashboard.
The summary comes from `description` in manifest.json (Chrome allows at most 132 characters).

## Summary

Copy selected or grouped tab URLs, optionally with titles or as Markdown links, and open pasted link lists as tabs.

## Description

Move lists of tabs in and out of your browser in one click.

COPY TABS
Copy the URLs of the tabs you've selected (Ctrl- or Shift-click), or of a whole tab group, to the clipboard. Use the toolbar button, a keyboard shortcut (Alt+Shift+C), or right-click any tab.

INCLUDE TAB TITLES (optional)
Tick "Include tab titles" to copy each tab's title along with its URL. Choose a style:
• Title above each URL, with a blank line between tabs:
  # Video title
  https://www.youtube.com/watch?v=abc123
• Markdown links as a bulleted list, which paste as clickable links in Notion, Obsidian, GitHub, Teams and Slack:
  - [Video title](https://www.youtube.com/watch?v=abc123)
When you copy a whole tab group with titles, the list starts with the group's name.

SET IT UP YOUR WAY
• Main button, Alt+Shift+C and the right-click item follow your "Include tab titles" choice.
• Alt+Shift+T always copies with titles. "Copy URLs only" is a third shortcut you can assign. Change keys at edge://extensions/shortcuts or chrome://extensions/shortcuts.
• Show both copy buttons: "Copy URLs" and "Copy with titles" side by side in the popup.
• Right-click menu: one item that follows your setting, or two items (URLs / with titles). The browser shows two or more items in a submenu under the extension's name; for both choices without the submenu, use one item plus the Alt+Shift+T shortcut.
• Line endings: match your system, Windows (CRLF) or Unix (LF).

OPEN A LIST OF LINKS
Paste a list into the popup and open every link as a tab, optionally in a new named tab group. The paste box is forgiving: lines starting with # are skipped, URLs are picked out of Markdown links and surrounding text, and a list copied with a group name re-creates that group. More than 20 links asks you to confirm first.

The "Help & options explained" link in the popup covers every option in detail.

PRIVACY
No data collected. No network requests, no tracking. Tab addresses and titles are read only when you copy, and the clipboard is never read. Only your options are stored.

Works in Microsoft Edge and Google Chrome.

## What's new in 1.5.0

• Copy tab titles along with URLs, as "# Title" lines or Markdown links.
• Tab group names are included when copying a group, and are restored when you paste the list back.
• New shortcuts: Alt+Shift+T copies with titles; "Copy URLs only" can be assigned a key.
• Choose one or two copy buttons, and one or two right-click items.
• Paste box ignores # lines and finds URLs inside Markdown links and text.
• New help page explaining every option.
Existing behaviour is unchanged until you turn the new options on.

## Links (both stores)

- Website / homepage: https://github.com/snowdej/edge-tab-url-copier
- Support URL: https://github.com/snowdej/edge-tab-url-copier/issues
- Privacy policy URL: https://github.com/snowdej/edge-tab-url-copier/blob/main/PRIVACY.md

Add this line to the end of the description:

Open source (MIT): https://github.com/snowdej/edge-tab-url-copier

## Chrome Web Store: Privacy practices tab

**Single purpose**

Copy the URLs (and optionally titles) of selected tabs or a tab group to the clipboard, and open a pasted list of URLs as tabs.

**Permission justifications**

| Permission | Justification |
|---|---|
| `tabs` | Read the URL and title of the tabs the user chooses to copy, at the moment they click copy; create tabs for pasted URLs. |
| `tabGroups` | Copy a whole tab group (and its name), and put opened tabs into a new named group when the user asks. |
| `contextMenus` | Add the "Copy selected tabs or this tab group" item to the tab right-click menu. |
| `clipboardWrite` | Write the copied list to the clipboard when the user triggers a copy. The clipboard is never read. |
| `offscreen` | Manifest V3 service workers can't use the clipboard, so a short-lived offscreen document writes the text and is closed straight away. |
| `storage` | Save the user's copy options (line endings, titles, title style, button and menu layout). |

**Remote code:** No, I am not using remote code.

**Data usage:** tick nothing. The extension collects no user data: tab URLs and titles are read only to put them on the user's own clipboard, and nothing is transmitted or stored.

Tick all three certifications (no selling data, no unrelated use, no creditworthiness use).

**Privacy policy URL:** https://github.com/snowdej/edge-tab-url-copier/blob/main/PRIVACY.md (push first so it shows the current version).

## Edge Add-ons: Properties and Privacy

- Category: Productivity
- Privacy policy: required because of the `tabs` permission. Use the same URL as above.
- "Does this extension access, collect or transmit personal information?": No collection or transmission. Tab URLs and titles are read only to copy them to the user's clipboard.
