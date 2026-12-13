# Store listing text

Paste these into the Edge Add-ons Partner Center and the Chrome Web Store dashboard.
The summary comes from `description` in manifest.json (Chrome allows at most 132 characters).

## Summary

Copy selected or grouped tab URLs, optionally with titles or as Markdown links, and open pasted link lists as tabs.

## Description

Share a set of tabs, save your research, or move tabs between browsers and computers, without copying links one at a time.

Select some tabs, or click inside a tab group, and copy all their links in one go. Paste the list into an email, chat, notes or a document. Later, paste a list back into the extension and every link opens as a tab, optionally in a new named tab group.

WHY USE IT
• Saves time: one click instead of copying each address by hand.
• Works with tab groups: copy a whole group and re-create it with its name on another computer.
• Readable lists: optionally include page titles, as plain text or Markdown links that paste as clickable links in Notion, Obsidian, GitHub, Teams and Slack.
• Fits how you work: toolbar button, keyboard shortcuts (Alt+Shift+C, Alt+Shift+T) or right-click any tab.
• Paste anything: a list, an email or a whole WhatsApp, Teams or Slack chat. Links are picked out cleanly and can be previewed and copied as a tidy list, each opens once, and disguised links (like https://bank.com@other.example) are skipped for your safety.

PRIVATE BY DESIGN
No data collected, no tracking, no network requests. Tab addresses and titles are read only when you copy, and only go to your clipboard. Free and open source: https://github.com/snowdej/edge-tab-url-copier

Every option is explained on the help page (the Help link in the extension's popup). Works in Microsoft Edge, Google Chrome and Firefox.

## What's new in 1.7.0

• Preview: turn a pasted chat or messy list into a clean list of links in your copy format, then copy it. Duplicates and suspicious links are removed; titles in the pasted text are kept.
• Copy tabs from several groups at once: each group's name is kept, and pasting the list re-creates every group.
• Group names are kept when you copy just some tabs of a group.
• Right-clicking a tab outside your current selection copies that tab or its group, not the old selection.
• The copy button says what it will copy (a group, selected tabs or this tab), and tells you when a group name was left out.
• Shorter right-click label: Copy tab URLs.

## What's new in 1.6.1

• Paste a whole chat (WhatsApp, Teams, Slack) or any text: links are picked out cleanly, without emoji, formatting marks or punctuation stuck to them.
• Each link opens once, however often it appears.
• www. links work without https://.
• Disguised links (a name before the site address, like https://bank.com@other.example) are skipped for your safety.
• The popup says what was skipped: duplicates, suspicious links, lines without a link.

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

## Firefox Add-ons (addons.mozilla.org)

Upload `dist	ab-url-copier-firefox-<version>.zip` (not the Edge/Chrome zip).

- Distribution: **On this site** (listed on addons.mozilla.org).
- Source code: **No**. The code is not minified, bundled or generated, so reviewers can read the uploaded files directly.
- Name, summary and description: same as above. The summary is limited to 250 characters, so the manifest one fits.
- Categories: **Tabs** and **Productivity**.
- Licence: **MIT**.
- Homepage, support site and privacy policy: same links as above.
- Data collection: declared in the manifest as none (`data_collection_permissions`), so there's nothing more to fill in.
- Requires Firefox 140 or later (first version with both the tab groups API and the data-collection declaration).

## Chrome Web Store: Privacy practices tab

**Single purpose**

Copy the URLs (and optionally titles) of selected tabs or a tab group to the clipboard, and open a pasted list of URLs as tabs.

**Permission justifications**

| Permission | Justification |
|---|---|
| `tabs` | Copying tab addresses is the extension's core feature. Chrome only exposes Tab.url, Tab.pendingUrl and Tab.title with the "tabs" permission; without it the tabs returned by chrome.tabs.query have no URL or title, so there would be nothing to copy. These fields are read in background.js (copyTabs) only when the user clicks copy, uses the shortcut or the tab right-click menu, and only for the selected tabs or tab group. They go to the user's clipboard and nowhere else. |
| `tabGroups` | Copy a whole tab group (and its name), and put opened tabs into a new named group when the user asks. |
| `contextMenus` | Add the "Copy tab URLs" item to the tab right-click menu. |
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
