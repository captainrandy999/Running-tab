# MyDay

In the Note or To-Do editor, tap **Dictate Note**, **Dictate Bullet** or **Dictate To-Do Item** to start recording in that format. With Dictate Note, you can also say “checklist item door levers, next item hinges” to add separate checkboxes, or “bullet confirm sizes” for a plain bullet. Plain speech still inserts text. Tap **Save** when ready.

**Dated bills and debts:** Give a Money entry an optional due date to see it in To-Do and the Android widget. Turn on a phone reminder to be notified on that date at the chosen time. Tap the To-Do row or alert to open the original Money entry. After paying or collecting, mark it settled in Money; the linked row and alert go away, but the entry stays in history. No payments are sent to a bank or payee. The entry date and due date are independent.


An Android-installable web app for **Money**, **To-Do**, **Shopping**, and reminders, with a firefighter-inspired logo.

[Open MyDay](https://captainrandy999.github.io/Running-tab/)

## One box, three lists

Tap a tab or swipe over the list to choose where ordinary typed text goes. Explicit voice commands work from any tab. Use the gear at the top to customize tab placement.

Open **Settings → Help & dictation** for working voice examples or select **Start walkthrough** to replay the first-run tour. Keep the in-app Help, walkthrough, and this README current when a release changes user-facing controls or behavior.

Tap **🎤 Dictate**, use the Samsung keyboard microphone, or type an entry. Then tap **Review** before **Confirm & Save**.

| Spoken entry | Saved in |
| --- | --- |
| “Customer owes me $250 for materials” | Money |
| “I owe Atlas $100 for supplies” | Money |
| “Remind me to call the supplier by Saturday” | To-Do |
| “I need to renew insurance by June” | To-Do, June 1 |
| “Remind me to submit receipts by the end of June” | To-Do, June 30 |
| “I need to buy milk and eggs and bread” | Shopping: three separate items |
| “Add bread and coffee to my shopping list” | Shopping: two separate items |

Shopping items can be checked off individually and deleted or restored to the active list; completed items can be cleared together. Shopping has no deadlines; use To-Do for dated tasks.

## Installation

Open the app link in Chrome for Android. Choose **Install app**, or Chrome's **⋮ → Add to Home screen → Install app**. You can launch the app from its phone home-screen icon.

The web interface is cached for offline use, but voice transcription may need connectivity.

## Privacy and local backup

[MyDay Privacy Policy](https://captainrandy999.github.io/Running-tab/privacy.html) is also available from Settings → Privacy. Android 3.31 disables the app’s automatic system backup; manual exports and opt-in Google Drive sync remain available.

Money uses local storage key `running-tab-simple-v1`, To-Do uses `running-tab-todo-v1`, and Shopping uses `running-tab-shopping-v1`. This preserves the existing Money and To-Do data and keeps all three categories separate. Entries stay in the browser's site storage on this phone, not GitHub. Browser dictation may use an online speech service.

Expand **Data & backup** to export a single JSON file containing all three lists. Restoring a current backup replaces all three lists after confirmation. Older v1 backups are still accepted: they replace Money and To-Do while leaving the current Shopping list untouched.

The browser/PWA reminder list behaves as a checklist. The native MyDay Android APK can also schedule phone notifications and snooze actions when notifications are enabled. Starting in 3.39, reminder notifications use the item’s extra details as the body, or leave it blank; the existing action buttons remain. Clearing browser site data may erase local records, so download backups if you start relying on the app.

**Reorder Shopping:** Drag the grip on an unpurchased item, or tap it and choose **Move up** or **Move down**. A store filter moves only the items shown, leaving other items in their existing slots. The order is saved on-device and included in backups and optional Google Drive sync.

## Relative reminder dates and calendar

**Tomorrow in To-Do:** Tasks and dated Money entries due tomorrow get their own section between **Today & overdue** and **Upcoming**. Calendar events follow the same grouping when shown in To-Do. Empty date sections stay hidden. In the app, cards are tinted to match their section headings in light and dark themes. The Android widget keeps its simpler styling. The Android widget’s To-Do tab (3.36+) also has Tomorrow for tasks and dated Money entries; device calendar events still open in its separate calendar view.

**Calendar events in To-Do (Android app):** Tap the calendar icon next to Settings on To-Do to show or hide calendar rows. A crossed-out icon means they’re hidden. You can flip the same switch or pick individual calendars under **Settings → Reminders & calendar**. Phone calendar access is required to show events. Hiding rows doesn't change the calendar or the widget’s separate calendar view.

You can dictate **“Add a reminder tomorrow”**, **“Remind me to call the supplier in 7 days”**, **“Remind me to renew insurance a week from now”**, or **“Remind me to return equipment for 7 days”**. The app calculates the calendar date on your phone and asks you to review it before saving. A generic request such as “Add a reminder tomorrow” creates an editable reminder titled “Reminder”.

In the To-Do review, tap the **calendar date button** to open a month grid. Tap a numbered day directly or navigate months with the arrows. The same popup includes **No deadline** and **Whole month** alternatives. No stacked deadline dropdowns are needed.

## Android home-screen widget (preview)

**Home-screen widget settings (Android 3.34+):** Go to **Settings → Home-screen widget → Show date shortcuts across the top**. All seven days share one scrollable list, with a fixed strip of date shortcuts above it. Tap a date to jump to that day; the dot marks events and the checkmark marks due tasks. Overdue tasks remain in their separate list. Turn the switch off to hide the shortcuts and keep the same list. This setting stays on the device and doesn’t change your data. On Android 3.35+, **Start the 7-day view on today** in the same settings section shows today plus the next six days instead of Sunday through Saturday, with or without date shortcuts. The arrows move seven days at a time; tapping 7-day again returns to today.

A native Android wrapper and **read-only, scrollable home-screen widget** are included under [android/](android/). The widget has Money, To-Do and Shopping tabs, shows full names and amounts, and opens the full app for entry editing. Tapping **🎤 Dictate** opens Android speech recognition in the app.

- [Download the MyDay Android APK](https://github.com/captainrandy999/Running-tab/releases/download/widget-preview/myday.apk).
- [Build details and Android setup](android/README.md).
- [Latest build status](https://github.com/captainrandy999/Running-tab/actions/workflows/android-widget.yml).

**Important:** The existing Chrome PWA and native Android app use separate browser storage. Export a backup from the old web app and restore it in the new Android app once. Afterward, use the new native app for edits so its widget automatically reflects changes.

## Notes and checklists
Use **New note** in To-Do, or expand any Note or To-Do and tap **Edit** to use the same editor. Say “Start a long note about the roof inspection” to open a new draft, or “Edit my roof inspection note” to open a saved note. Say “Edit a note” to pick an active note or start a new one. Completed notes are not included in voice lookup. The microphone stays off until you tap Dictate in the editor. For a quick one-line note, continue to say “Take a note that…”.
Use **Bullet** for plain text or **+ Checklist item** for a checkbox. A dated checklist item appears in the app’s dated To-Do list with its parent title; open it to jump to that checkbox. Checking it off in either place changes the same entry. Existing text and legacy To-Do bullets are not converted. A due date on a checklist item does not schedule a phone alert.
**Close** keeps editor drafts on this device; **Save** makes the changes part of the note. Cancelling a dictated quick-entry review clears the dictated entry box.

## Dictated notes

Say `take a note that …`, `make a note that …`, or `note …`. Day2Day recognizes a Note instead of a reminder, suggests a short topic from the dictated content, then opens the existing editable review. Only **Confirm & save note** saves the entry. In To-Do, a note uses the same completion checkbox as a reminder, and its topic expands to show the full note. An optional date can be chosen. Notes share the existing To-Do storage and backup, keeping older records intact.

## Task completion, deletion and named-note dictation

Active To-Do entries and notes **do not show Delete**. Check the checkbox to move an entry into the collapsible **Completed** section; only there can it be deleted, or unchecked to restore it to active.

In addition to the automatic note-topic command, say **“make a note called Roof Inspection that the shingles need replacing”** or **“record a note called Supplies, buy more 2x4 lumber.”** The specified name becomes the note title and the remaining words go into its body. Named notes still open the editable Review screen and require manual confirmation before saving.

## Edit saved note bodies and voice reminders with upfront dates

Expand a saved To-Do Note, tap **Edit note**, update the full body, then **Save changes** (or **Cancel**). This works for active and completed notes. Editing preserves the title, due date, and completion checkbox. Changes sync to the widget and existing JSON backups.

The date parser supports both **“Remind me in 3 days that I need to check the invoice”** and speech recognition's shortened **“In 3 days that I need to check the invoice”**, plus prior date styles. The editable Review step remains mandatory.

## Web-only Google account login (staged, not yet active)

The browser version has a **Google Identity Services OAuth login gate** prepared in `web-auth.js`. Its public client ID goes in `web-auth-config.js`. The gate remains **disabled** while the ID is empty, so users won't be locked out of any existing local records during setup. The native Android WebView is intentionally unchanged and does not attempt unsupported Google sign-in inside the WebView.

**Configuration:**
1. Create/select a Google Cloud project in [Google Auth Platform](https://console.cloud.google.com/auth/overview), select **External / Testing**, and add the intended Google account as an authorized **Test user** (Google enforces the test-user allowance).
2. Enable **Google Drive API**.
3. Create an OAuth **Web application** client with **Authorized JavaScript origin** exactly `https://captainrandy999.github.io` (no `/Running-tab` path).
4. Put **only the public client ID** in `web-auth-config.js`; do not put an OAuth client secret, password, token, or API key in this public repository.
5. After deployment, verify Google login and offline access on a test browser before relying on it.

The browser requests scopes `openid email https://www.googleapis.com/auth/drive.appdata`; Google returns a short-lived access token. The app calls Google's authenticated userinfo endpoint to verify the selected Google account before unlocking the browser interface and associates that browser's local data with that account's Google subject ID. Google tokens are **memory only**; they are not persisted in local storage.

After an online login, a locally saved trusted-device marker allows that same browser to reopen existing local data offline for 30 days. A sign-out removes that marker but not the records themselves. This trusted-device marker is a **convenience feature, not strong local-device encryption**: do not use it on a shared or untrusted computer.

**Limitations:** The GitHub Pages source is public, so this gate cannot make the site's source code or locally cached storage private against somebody with browser/device access. Real Drive data privacy will rely on Google's user OAuth authorization and appDataFolder permissions. Google Cloud Testing limits authorization to configured test users. Cloud synchronization is a separate implementation step; signing in alone does NOT synchronize the entries, and the Android app still needs a separate supported account-flow for synchronization. Access tokens expire and reconnecting will require Google interaction without a backend.

## Google OAuth login activated (web-only)

The Web OAuth 2.0 client ID in `web-auth-config.js` is for Google Cloud's existing Google OAuth web client. The client ID is public; no secret is stored in this repository. The browser version now prompts for Google login; access requires a Google account authorized by the project's OAuth consent configuration (test users while in Testing). The native Android WebView does not use this web login and continues to access local records.

**Google Cloud setup:** In Google Auth Platform → Audience, keep External/Testing and add the intended account under Test users. In Google Auth Platform → Clients → your existing web client, ensure Authorized JavaScript origins includes `https://captainrandy999.github.io`. Enable Google Drive API to authorize the `drive.appdata` scope. The consent flow may ask for approval.

**Important:** Google Drive data synchronization is NOT implemented yet. This change gates the browser interface and grants a short-lived token for future Drive operations, but all existing entries still live on each device. An approved account on a different device won't see those entries until the synchronization layer is added. Local trusted offline access is permitted for 30 days after a successful login. Sign out removes the trusted offline marker, but not local data.

## Add details to an existing To-Do

Tap any To-Do's title to expand it, choose **Add note** (or **Edit note**), type the details, and **Save changes**. The original task title remains the subject and the record stays a normal To-Do with its existing due date and completion state; no separate note record is created. Existing stand-alone Notes can still be edited. Both active and completed items support attached details, and Delete remains only in Completed.

## Google Drive synchronization (browser/PWA only, offline-first)

Once the Google Cloud Drive API is enabled and Google has authorized the `drive.appdata` scope, the browser version synchronizes Money, To-Dos, Notes and Shopping using `running-tab-cloud-v1.json` in its private Google Drive `appDataFolder`. The Drive app-data folder isn't visible in the normal Google Drive UI. A **Sync now** button and status display connection, offline state and sync errors.

The app still **saves every change locally first**. When signed in, opened, or reconnected, it downloads the Drive file, uses a **three-way per-ID merge** against its last successful synchronized state, and uploads changes. This preserves local offline edits, remote additions and known deletions. When the same entry has incompatible changes on two devices, sync stops and keeps both copies as they are; make manual JSON backups and resolve the conflict before continuing. Version checks reduce risk of overwriting simultaneous modifications, but this is designed for one device at a time, not concurrent multi-user updates.

**Rollout limitation:** Google Drive sync currently works in Google-authenticated **browser/PWA** Day2Day. The separate Android APK bypasses browser Google sign-in and still uses its own local data until we add a supported native Android OAuth flow. Existing APK entries are not silently uploaded or replaced; use the Chrome browser on the phone/tablet and your PC to test cross-device sync safely. Retain JSON backups.

If opened offline after an authorized online visit, browser/PWA data remains accessible; changes wait locally and synchronize after connectivity and Google authorization return. Google tokens remain in memory and are never stored persistently.

## Android APK native Google Drive sync (v1.6, requires Android OAuth client registration)

The existing `web-drive-sync.js` now runs inside **both the browser and the new Android APK**, using exactly the same `running-tab-cloud-v1.json` file in Google Drive `appDataFolder`. The native app gets a Google OAuth access token via Google Play Services `AuthorizationClient`, **not** via Google sign-in embedded in the WebView. `web-auth.js` verifies the token against Google's HTTPS userinfo endpoint before unlocking sync. Browser sign-in and public GitHub Pages remain unchanged.

**Google Cloud Console setup required:** In the same Google Cloud project used for the web OAuth client, create another OAuth client of type **Android**, with package name `ca.runningtab.widget` and the **SHA-1 signing fingerprint of the installed APK**. Retrieve the SHA-1 from the project's GitHub Actions signing-verification log; it is printed as `ANDROID_OAUTH_SHA1=...`. The project's existing Android signing certificate is SHA-256 pinned to prevent accidental signing-key rotation. Do NOT use a different debug.keystore's fingerprint. No Android OAuth client ID needs to be embedded in the app source, and no secret is stored in GitHub.

After Android OAuth registration, install the new APK **over the existing installation** (do not uninstall or delete local data). Open it while online, tap **Connect Google**, grant the same Google account access to its Drive app data, then wait for **Synced with Google Drive**. The APK uses the same three-way per-entry merge used by the working browser sync; existing local APK entries and remote web entries are merged by ID. Google may need time to propagate the newly added Android OAuth credential. Every change still saves locally first, and offline changes wait for reconnection. Native widget snapshots remain based on local saved lists.

The access token is held only in process memory. Google Play Services may silently return an authorized token on later app opens; if consent is needed, tap Connect Google. Disconnect revokes Android app access and stops syncing, without deleting local entries or Drive backups. For safety, take a JSON backup before the first cross-device merge. The Google Cloud OAuth Testing policy may periodically require reconnection.

**Deployment/testing:** A successful GitHub Actions APK build proves the source compiles. The actual Android Google consent screen and API connectivity must still be tested on the user's Samsung after registering the Android OAuth client.

## Cloud To-Do refresh fix

The Drive JSON field is `todos`, but the To-Do UI and Android widget listen to `runningtab:todo-changed` (singular). Previously the sync engine fired `runningtab:todos-changed` after applying downloaded entries. As a result, downloaded reminders could be saved on the device without immediately appearing in the To-Do interface. The shared sync engine now fires the correct event without changing stored records, Google Drive data, the APK signing identity, or the v1.5 rollback.

## Remember trusted web browser for 30 days (no repeated login gate)

After a successful Google login, Day2Day saves a **30-day trusted-browser marker**, associated with the verified Google subject ID. Subsequent visits on the same Chrome browser/PWA now open the locally saved Day2Day lists immediately, whether online or offline; users no longer have to click **Sign in with Google** merely to view or edit their local entries. The Google Drive OAuth access token is **still short-lived and kept in memory only**. For cloud synchronization after restarting the browser, tap **Reconnect Google** (Google may reuse the previously approved account without showing the account chooser). The sync status clearly distinguishes local-only edits from successfully synchronized Drive data. **Sign out** removes the trusted-browser marker, so re-opening the app requires a fresh login; after 30 days the trusted marker also expires. Browser storage clearing, private/incognito mode, or using a different browser will also require login. This trusted marker is convenience, **not strong authentication or encryption**; only enable it on your own device. Native Android Google authorization remains unchanged and can refresh through Play Services.

## Clean bottom Admin drawer (web, PWA, Android)
The account controls, Drive sync status and Sync now button, backup/restore status and tools, optional install prompts, and sign-out/disconnect controls are all grouped in one compact **⚙️ Admin** drawer below the Money, To-Do/Notes and Shopping panels. The drawer is closed by default. Its tiny summary shows only Synced / Syncing / Offline / Reconnect / Check sync, with detailed messages and account emails inside. Backups are nested under **Backup & restore**, including per-list delete options. All original control IDs, data storage keys, authorization flows, and JSON formats are preserved. The `#dataTools` backup deep link opens both nested drawers. Older APKs without Google support hide non-working cloud panels. This is a webpage-only change; no APK reinstall needed.

## Money: expandable colored transaction cards, inline editing and notes

Inside each person's total, individual Money transactions now appear as distinct, softly colored cards: **green when they owe you**, **rose when you owe them**. Tap a transaction card to open its details. Like To-Do notes, it has **Add note / Edit note**, plus **Edit entry** to adjust the person, direction, amount (or Price TBD), description, and date. Both actions open a single inline editor, with **Save changes** and **Cancel**. Text is escaped when displayed, validated before saving, and capped at 12,000 characters for additional notes.

Each edit updates the **same stored transaction ID**, preserving its creation timestamp and all existing records; no duplicate entry is created. Person and global totals immediately recalculate. Notes use optional `body` text on each Money record, which existing JSON backup and Google Drive per-ID merge preserve without a migration. The currently expanded person's details remain open when an entry is saved, and editing can move an entry to a different person. The cloud sync engine now only dispatches screen-refresh events for lists that actually changed, to avoid unnecessarily resetting an open editing form. No APK reinstall required.

**Refined note flow:** Tapping **Add note** or **Edit note** now displays only a note textarea and Save/Cancel, matching To-Do note editing. **Edit entry** exposes amount, direction, person, description, date and note. A note-only save preserves every existing transaction field except the note and update timestamp.

## Shared color flow across all lists

Money's existing soft green / rose transaction cards establish the visual language. **To-Dos** use warm amber for unfinished tasks, muted rose for overdue dates, and green for completed tasks. **Notes** use gentle violet while active; when marked complete, they use the same green completion styling. **Shopping** uses soft blue for items to buy and green for purchased. Each card has a matching left border, a readable status pill, and the existing title/date or completion controls. Bottom navigation uses a muted selected color for the current section. Status is always spelled out, so color is not the only indicator. All storage IDs, checklist behavior, note editing, Money records, backup format, Google Drive synchronization, widget integration, and offline behavior stay unchanged. This is a web-asset update requiring no new APK.

## Tomorrow and day-after-tomorrow speech reminders

The parser recognizes relative date phrases before or after the task, including `remind me tomorrow to...`, `remind me the day after tomorrow to...`, `remind me to call tomorrow`, and `remind me to call the day after tomorrow`. Punctuation from speech transcription is tolerated, and the full two-day phrase is parsed before the shorter one-day `tomorrow`. Other numeric, weekday, and month parsing is retained. Dates are populated on the To-Do review form. This web-asset-only update preserves all existing saved records, Google Drive sync data and Android APKs.

## Night mode in the app

Open **⚙️ Settings** and tap **🌙 Night** under **Appearance** to switch the entire app (including Money, To-Do, Shopping, forms, and calendars) to a dark interface. Tap **☀️ Day** to restore the light interface. The preference is saved locally on this device; it does not alter records or Google Drive synchronization. This is a web-asset change, so the Android app does not need a new APK. The separate home-screen widget retains its own night toggle.


## Navigation below entry and direct keyboard input

The navigation bar directly below the main entry section holds Money, To-Do and Shopping; the Day/Night toggle now lives in **Settings → Appearance**. The old Admin drawer is now called Settings, while the bottom-fixed navigation and app heading remain removed. Choose a tab and type without voice-command phrasing:

- **To-Do:** `Call the supplier tomorrow` or `Pay invoice the day after tomorrow` (relative date parsed before saving)
- **Shopping:** `milk, eggs, bread` (multiple items)
- **Money:** `Customer $75 for materials` (defaults to **They owe me**, editable on Review)

The current tab changes the entry placeholder and its example. Full voice commands and explicit natural-language instructions continue to work even if another tab is selected. Nothing saves until the user confirms the Review form. Existing local records, optional Google Drive synchronization, and backup structure are unchanged. This is a web-asset update that does not require a new APK.


## Transient confirmation messages

Success confirmations, including **Entry deleted**, now automatically disappear after about 4 seconds. Validation errors remain until addressed. The menu stays directly below the complete shared entry card. The browser and Android WebView may need to be fully closed and reopened to load this update because the PWA uses an offline service-worker cache. Existing records and storage keys are unchanged.

## Calendar and phone reminders (web v38 / Android v1.7)

An exact-day To-Do now has **📅 Add to calendar**, which opens a draft in the phone's Samsung/Google calendar (native Android APK) or Google Calendar's web event editor (browser/PWA). **The user must save the draft in the calendar.** This is one-way handoff, not a background two-way calendar sync. Day2Day does not ask for calendar read/write access and does not silently add events. Dates without a specific day can be changed with **🔔 Date & alert** first.

When reviewing a new To-Do, select a day, time (default 9:00 a.m.), and optionally **Notify me on my phone**. Existing and new To-Dos can change their date, time, and phone-alert setting via **🔔 Date & alert**. Timed fields `remindTime` (HH:mm) and `notify` (boolean) are added to the existing To-Do record and travel through the normal JSON backup / Google Drive sync.

Native Android v1.7 schedules on-device alarms and displays a notification even when its WebView is not running. Use **Settings → Reminders & calendar → Enable phone notifications** and approve the Android permission (Android 13+). Marking a To-Do complete, deleting it, or editing its time cancels/replaces its alarm. Upcoming alarms are restored after phone restart and time/timezone changes. Alerts may be delayed by Android battery saving and inexact-alarm restrictions; no promise is made of an exact-to-the-minute notification. The Android system's permission can be changed under Settings → Apps → Day2Day → Notifications.

**Important:** Phone alarms require the updated **Android v1.7 APK**, not just refreshed website files. The browser/PWA shows calendar options but does not pretend to provide reliable background notifications: use the calendar's notifications when running it in Chrome. This feature does not create a paid service or third-party reminder server.

### Spoken reminder times

The To-Do parser recognizes **“Remind me tomorrow at 3pm to call Cody,” “Call Cody at 3pm tomorrow,”** and **“Remind me at noon tomorrow to check the order.”** It extracts the time into the editable reminder time field while retaining the due date. Supported forms include 12-hour AM/PM, 24-hour HH:mm, noon, and midnight. Without a spoken time, the review defaults to 9:00 a.m. Phone alerts still require the updated Android APK and notification permission.

## Relative reminder times and 8 AM defaults (v40)

The To-Do speech/text parser now understands **“remind me in 15 minutes to do x”**, **“remind me tomorrow morning at 9 that I have to do x”**, **“remind me tomorrow that x”**, and **“remind me next Tuesday that x.”** It also accepts minute/hour durations such as *in fifteen minutes* and *in an hour and 15 minutes*, and morning/afternoon/evening modifiers with bare clock times (e.g., *tomorrow afternoon at 3* means 3 PM).

Date-only reminders default to **8:00 AM local phone time**, instead of 9 AM. Relative durations are computed from the current device time and rounded up to the next minute so the alarm is never scheduled earlier than requested; the exact time still appears in Review for correction. A duration crossing midnight correctly moves the reminder to the following date. “Next Tuesday” means the next occurrence of Tuesday (or seven days from now if today is Tuesday); trailing phrases such as “by next Tuesday” follow that rule too.

The change affects newly reviewed reminders and missing-time defaults; it does not silently alter existing saved alerts. The updated Android APK v1.7 already supports the resulting day/time fields, so **no new APK install is needed** for this parser update. Android's battery-related alarm limitations still apply.

## Voice and typed navigation to Google Maps (v41)

Say or type **"Get me to Home Depot in Lethbridge"**, **"Navigate to Costco"**, **"Take me to 123 Main Street, Calgary"**, or **"Get directions to the airport"** in the shared entry box. Built-in Android dictation and browser speech recognition automatically process the spoken command when recognition finishes; typed commands can use **Review**. This launches Google Maps directions with `api=1`, the spoken destination, `travelmode=driving`, and `dir_action=navigate`. Google Maps uses the device's current position if available and begins turn-by-turn navigation where supported; otherwise, it presents a route preview or asks for an origin. If the destination is ambiguous, select the correct result in Maps.

Navigation commands are **actions only**: no Money, To-Do or Shopping record is created, no app location permission is requested, and no user location is read by Day2Day. Ordinary entries use the same review-and-confirm workflow as before. This is a web-only update; the installed Android wrapper already opens outgoing Google Maps links externally, so no new APK is required.


## Pin feature removed (November 2026)

The experimental **Drop a pin here** feature, saved-pin list, and voice shortcuts for pins have been removed. Regular **Navigate to…** and **Get me to…** destination-based Google Maps navigation continues to work. No GPS permission is requested by Day2Day. Existing pin data from the short-lived test version is not erased on upgrade, but is no longer shown or used by the app.


## Brighter section selector and reminder snoozes (web v44 / Android v1.10)

The selected **Money**, **To-Do**, or **Shopping** control now uses a bright teal highlight with contrasting text in both day and night mode. The inactive controls remain muted so it is clear which list is open.

The Android v1.10 APK adds three notification actions on each dated To-Do alert: **15 min**, **1 hour**, and **4 hours**. Tap one to dismiss the current alert and schedule another notification after that interval. A To-Do can be snoozed repeatedly. The original To-Do due date/time stays unchanged, and snoozes are cancelled if that To-Do is completed, removed, has its date/time changed, or has phone notifications disabled. Snoozes are private to the Android device and are rescheduled after restart. Android battery/notification policies may delay a reminder beyond the requested interval. Browser/PWA users can still use calendar events but cannot get these native snooze actions without the updated APK.


## Day2Day branding and widget launch icon (Android v2.0)

**Day2Day is the new name for Running Tab.** The Android home-screen widget has a small Day2Day **2** icon in its upper-left corner; tap it to open the full app at the selected Money, To-Do, or Shopping section. The title also opens the app, and the compact microphone button still launches dictation. The app label, launcher icon, browser title, and installable web-app icons use the new brand.

This is an **in-place upgrade**: the Android application ID, signing certificate, hosted URL, storage keys, Google Drive data filename, and backup JSON format stay the same. Existing entries and sync compatibility are preserved. New manual backup downloads use a `day2day-backup-YYYY-MM-DD.json` filename; older Running Tab JSON backups still restore normally. You may remove the separate app shortcut from the home screen without uninstalling Day2Day because the widget icon now launches it.

## MyDay branding (Android v2.1)

The app is now **MyDay**, with a cream firefighter helmet and checkmark over crossed teal firefighter axe and Halligan. The Halligan matches the chosen reference: an adz and pike at the head, with a two-pronged fork at the other end. The new icon appears on the Android launcher, the widget's top-left shortcut, the web app and the PWA.

Install **[myday.apk](https://github.com/captainrandy999/Running-tab/releases/download/widget-preview/myday.apk)** over the existing Day2Day APK. The Android application ID `ca.runningtab.widget`, signing identity, site URL, data keys, Google Drive sync data, reminders and saved entries stay the same; no uninstall or data migration is needed. New JSON backup downloads are named `myday-backup-YYYY-MM-DD.json`, and old backups are still accepted.

## Dictate edits to Notes and To-Dos (Android v2.2 / web v47)

Open an existing To-Do or Note, tap **Edit note** or **Add note**, then use **🎤 Dictate** immediately to the left of **Save changes**. The keyboard closes and MyDay opens voice input. Recognized text is appended to the existing note details, without erasing previous text or creating another To-Do. Review the result, edit it if necessary, and tap **Save changes** to store it. Cancelling dictation leaves the original text untouched. The same button is available when editing additional notes attached to Money entries.

## Widget item links and compact editor buttons (Android v2.3 / web v48)

The **Dictate**, **Save changes**, and **Cancel** buttons in inline Note, To-Do and Money editors are smaller and stay on a single row, including on narrower phones.

Tapping a specific row in the Android home-screen widget now opens that item: a Money person expands to show their entries, a To-Do or Note opens its details, and a Shopping item scrolls into view. The target gets a brief gold outline so it is easy to find. The top-left widget shortcut and title still open the currently selected section as before. No item IDs or local data formats were changed.

## Widget jump alignment fix (web v49)

Jumping to a specific widget item now scrolls the page **vertically only**. The horizontal Money/To-Do/Shopping carousel is clipped without becoming a scrollable container, and its horizontal offset is reset whenever a tab opens. This prevents sideways misalignment and half-visible tabs after a widget jump. The existing MyDay v2.3 Android app receives the fix from the hosted website; no APK reinstall is needed.

## Settle individual Money entries (Android v2.4 / web v50)

Expand a Money person, then expand a transaction. Use the **Mark settled** checkbox to mark that specific debt paid or resolved. Its original amount, date, description, and notes remain in the person’s history, with a visible ✓ Settled status. Checkmarked transactions are excluded from the outstanding **Owed to me** and **I owe** totals in both the app and native Android widget. Uncheck the box to reopen the transaction and restore its outstanding balance.

Unpriced active debts now show **Price TBD** instead of the misleading **Settled** account label. **Settled** appears for an account only if all its entries are explicitly checked off. A zero net balance with still-active priced entries shows **No balance**. Existing records remain outstanding by default; backup and Drive formats preserve the new optional settled flags without migration.

## Compact unknown-amount labels (Android v2.5 / web v51)

Money now displays **$ TBD** wherever an amount has not yet been entered, including review summaries, individual entries, account totals, and the Android widget. Multiple outstanding unknown amounts are shown as **2 × $ TBD**. No balances, entry values, or settlement states change.

### Calendar in the home-screen widget (3.19+)

The Calendar toggle is immediately to the right of the microphone at the bottom left (3.20+). Tap Today, Week or Month, and use the arrows to change the date range. Week labels all seven days, even if they are empty. Tap a date in Month for an inline preview below the grid, or tap it again to close the preview. Tap the calendar icon again to return to the previous widget list. Android launcher widgets use buttons for navigation rather than horizontal swipes.

MyDay due and overdue tasks appear even if they were never sent to a calendar. Tap **Show calendar events** once if you want to grant read-only access to visible calendars synced to this device. Only Android's permission prompt opens, not the MyDay app. Calendar details stay on the device. The app itself has no calendar view.

Adding a task to your device calendar still opens a draft. After you save it, its MyDay link lets the widget show the linked event and task only once. Older, unlinked events aren't matched by title or time. Existing entries and storage stay in place when updating.
