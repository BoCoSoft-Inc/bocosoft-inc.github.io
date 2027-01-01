# bocosoft-inc.github.io

BoCoSoft's public website, served by GitHub Pages at https://bocosoft-inc.github.io/.
Plain HTML and one stylesheet: no build step, no cookies, no analytics.

| Page | URL | Use it for |
|---|---|---|
| Apps | `/` | Marketing URL |
| Privacy policy | `/privacy/` | App Store Connect > App Privacy > Privacy Policy URL |
| Support | `/support/` | App Store Connect > Support URL |
| Privacy, Spanish | `/es/privacy/` | Privacy Policy URL of the Spanish listings (Axolotl Canal only) |
| Support, Spanish | `/es/support/` | Support URL of the Spanish listings (Axolotl Canal only) |
| Telenanna, from an invitation | `/telenanna/` | The link the app puts in its invitations. Never move it. On release day follow the comment at the top of the file |
| Nightstep card | `/nightstep/card/` | The link a parent sends from Nightstep's Over to You (tiptoe spec F-OVER). What it shows is in the link after the `#`, never on the server. Never move it |
| Nightstep, add a helper's log | `/nightstep/add/` | The link in a helper's message. Opens Nightstep, or shows the entries. Never move it |
| Telenanna demo video | `/telenanna/demo/` | Link for Apple's featuring request. Unlisted: no page links to it and search engines are asked to skip it |

The Spanish pages say the same as the English ones about Axolotl Canal. Change both in the same pull request.

Each app has an anchored section on both pages, so its App Store listing links straight to it:
`https://bocosoft-inc.github.io/privacy/#world-newspapers` and `https://bocosoft-inc.github.io/support/#world-newspapers`.

## Adding an app

1. Check what the app really does: network calls, SDKs, iCloud, analytics, `PrivacyInfo.xcprivacy`.
2. Add an `<h2 id="app-slug">` section to `privacy/index.html` after the last app, using the same headings as The World Newspapers (what stays on the device, what is sent, to whom, how long, how to turn it off).
3. Add its entry to the table of contents, a section to `support/index.html` and a card to `index.html`.
4. Update the effective date at the top of the policy.
5. Make sure the App Store privacy label says the same thing as the policy.

## Changing an app's data practices

Update the app's section **before** the build that changes behaviour is submitted (Apple Guideline 5.1.1 and the Paid Applications Agreement 2.1 require an accurate policy). Analytics: name the provider, its server location and retention when the first vendor is wired in.

## World Newspapers morning cards

`morning/` holds the page each sent morning card opens on, one per country and weather. It is made by World Newspapers `tools/morning-web/build.py` and `pictures.js`: change it there, never here. Links people have sent must keep working, so don't remove or rename a page.

## World Newspapers radio switch-off list

`world-newspapers/radio-off.json` lists radio station ids (from the app's `radio.json`) that must no longer play inside The World Newspapers. The app reads it when a country page shows radio; a listed station falls back to a link to its own player. To honour a station's request the same day, add its id here and merge: GitHub Pages serves it within minutes. Rules: World Newspapers `docs/radio.md`.

## Links that open an app

`.well-known/apple-app-site-association` tells iPhones which addresses open which app (Apple's universal links). Only `/nightstep/add/` does, in Nightstep. iPhones read it from Apple's copy, which can lag a day behind. Keep it valid JSON with no file ending.

## Nightstep card

`nightstep/card/` and `nightstep/add/` are plain scripts with no build step. Their content policy lets them load only their own files and contact nobody: keep it that way, the privacy policy promises it. `handover.js` writes the same link format as `Handover.swift` in the tiptoe repo, so change both together. Cards already sent must keep working. Words in every language are in `words.js`. Test with `node --test tests/*.test.js`.
