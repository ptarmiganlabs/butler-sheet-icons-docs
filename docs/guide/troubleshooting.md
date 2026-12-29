# Troubleshooting

This guide covers common issues and solutions when using Butler Sheet Icons. Most problems fall into a few categories: authentication, configuration, or environmental issues.

## Quick Diagnostic Steps

Before diving into specific issues, try these general diagnostic steps:

### 1. Verify Installation

```bash
butler-sheet-icons --version
butler-sheet-icons --help
```

### 2. Test with Verbose Logging

```bash
butler-sheet-icons qscloud create-sheet-icons --loglevel debug
```

### 3. Run in Non-Headless Mode

```bash
butler-sheet-icons qscloud create-sheet-icons --headless false
```

### 4. Check the browser can actually be used {#check-the-browser-can-actually-be-used}

```bash
butler-sheet-icons browser check
```

::: warning Requires BSI 5.0.0 or later
In earlier versions use `butler-sheet-icons browser list-installed`, which lists the
cache but cannot tell you whether the browser starts on this machine.
:::

This is the single most useful thing to run before anything else on this page, and the
single most useful thing to attach to a support issue. It contacts nothing, changes
nothing, and exits `1` when a real thumbnail run would fail here. See
[browser check](/reference/browser#check).

## Fixed in 4.1.0: options and messages that told you the wrong thing

::: warning Requires BSI 4.1.0 or later
If you are running an earlier version, the behaviour described below still applies to you and the workarounds may still be needed.
:::

Five fixes in 4.1.0 share a theme: Butler Sheet Icons accepted something, or reported something, that did not match what it actually did. If you built a workaround around any of them, it can now be removed.

### Two options that never took effect

| Option                    | What happened before                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------------ |
| `--skip-login` (QS Cloud) | Silently ignored. Login was always attempted, and the log line announcing the skip could never appear. |
| `--port` (QSEoW)          | Not available, so a Qlik Sense server on a non-default port could not be reached without a proxy.      |

Both now behave as documented. If you set `--skip-login` and worked around it being ignored, that workaround is no longer needed.

### Three errors that named the wrong cause

These did not change what fails — they changed what you are told, which is the difference between a five-minute fix and an afternoon.

| Symptom                                                                                                    | Before                                                                                          | Now                                                      |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| A certificate file exists but cannot be read — wrong permissions, or a directory where a file was expected | Reported as a **missing** certificate, sending you to look for a file that was there all along  | Reports that the file could not be read, and why         |
| The Qlik Sense server answers, but with something unexpected — a proxy login page, an error body           | Reported as a **missing content library**, sending you to check a content library that was fine | Reports that the server's answer could not be understood |
| A per-app lookup fails for one app                                                                         | Surfaced as an internal error, with no indication which app                                     | Names the app and continues with the rest                |

If you have monitoring rules or log filters matching the old wording, they will stop firing. That is the point — but they need removing.

## Changed in 5.0.0: a run's log lines are the run card {#run-card-log-lines}

**Symptom:** after upgrading, a script or monitoring rule that greps for `App version:`, `About to process app`, `Done processing app`, `Processing sheet N:`, `Removing icon for sheet`, or `Using blurred thumbnail` finds nothing, even though runs succeed.

Those lines were replaced or moved to `verbose` when the [run card](/guide/concepts/run-card) — a PLAN block before writes, countable progress lines, and a closing `RESULT ok`/`RESULT FAILED` verdict — became every thumbnail run's output. The run card page carries the [full old-to-new migration table](/guide/concepts/run-card#breaking-change-log-lines-that-scripts-may-grep-for).

Two things to keep in mind while adjusting:

- **The exit code remains the reliable automation signal** — 0 on success, 1 on failure, and from BSI 6.0.0, [2 when only part of the work was done](/reference/commands#what-exits-with-2).
- The `RESULT` block closes every real run **that reaches app processing**. A run that aborts earlier (failed connection test, missing certificates, invalid option) exits 1 with error lines and no `RESULT` block, so do not key success/failure detection on the `RESULT` line alone.

## Run Failures and Exit Codes {#run-failures-and-exit-codes}

::: warning Requires BSI 4.0.0 or later
Earlier versions always exited with `0`. If your automation never reported a failure before upgrading, that is why — see [Exit codes and job status](/guide/advanced/ci-cd#exit-codes-and-job-status).
:::

An exit code of `1` means that nothing succeeded, and `2` that some of the work was done and some could not be (BSI 6.0.0 or later; earlier versions exit with `1` in both cases). See [Exit codes](/reference/commands#exit-codes) for the whole list. Butler Sheet Icons logs a reason. Match the message you see below.

### `Failed to process N of M app(s)`

Some apps in the run could not be processed. The other apps were still attempted — one bad app does not stop the rest — and this line is the summary at the end.

Each failed app has its own line earlier in the log naming the cause:

```
CLOUD PROCESS APP: Failed to process app b: engine unreachable
Failed to process 1 of 3 app(s)
```

**What to do:** find the per-app lines and treat each cause separately. They are ordinary failures — an unreachable engine, an app the account cannot write to, a published app — and are covered by the sections below.

A per-app line reading `Lost the engine session while processing app … at sheet N` is a different case: the connection to Qlik Sense dropped mid-app. See [The connection to Qlik Sense drops in the middle of a run](#engine-session-dropped-mid-run).

### `Only partly processed N of M app(s)` {#only-partly-processed}

::: warning Requires BSI 6.0.0 or later
Earlier versions counted these apps as failed.
:::

In each of these apps, at least one sheet was done and at least one could not be. The sheets that were done stay done. Each app has its own line earlier in the log, ending in the reason:

```
warn: QSEOW PROCESS APP: App a1b2c3d4-... was only partly processed: Failed to create a thumbnail for 1 of 9 sheet(s) in app a1b2c3d4-...
warn: Only partly processed 1 of 3 app(s)
```

**What to do:** the reason is one of the two messages further down, [`Failed to update N of M sheet(s)`](#failed-to-update-some-sheets) or [`Failed to create a thumbnail for N of M sheet(s)`](#failed-to-create-a-thumbnail-for-some-sheets). Fix the sheet it names, then run the app again: every sheet in it is done again, which does no harm.

### `No apps to process`

The options you supplied matched no apps at all. This is reported as a failure, not a silent success: work was requested and none happened.

```
No apps to process. Check the --appid and --collectionid options.
```

On Qlik Sense Enterprise on Windows the hint names `--appid` and `--qliksensetag` instead.

**What to do:** check the selection options themselves. Common causes are a collection that exists but contains no apps, a tag that no app carries, or an app ID that has been deleted. On QS Cloud, `butler-sheet-icons qscloud list-collections` shows which collections exist.

From BSI 6.0.0, a tag that does not exist at all does not end here. It stops the run earlier, with [a message that names the tag](#tag-does-not-exist).

### `names a tag that does not exist in the Qlik Sense repository` {#tag-does-not-exist}

::: warning Requires BSI 6.0.0 or later
Earlier versions treated such a tag as one that matched nothing. The run carried on without it.
:::

On QSEoW, `--qliksensetag`, `--blur-sheet-tag` or `--exclude-sheet-tag` names a tag that is not in the QMC. The run stops before its first app, with exit code `1`:

```
error: --qliksensetag names a tag that does not exist in the Qlik Sense repository: "Montly". Without it the apps it should select would be left out of the run, so the run was not started.
```

**What to do:** compare the name with the tags listed on the next line of the log. The tag may be misspelled, or have been renamed in the QMC. If you can see the tag in the QMC, check that the account named by `--apiuserdir` and `--apiuserid` may read it. The details are in [The tag must exist](/reference/qseow#qliksensetag-must-exist) for `--qliksensetag`, and in [A blur tag must exist](/guide/concepts/sheet-blurring#a-blur-tag-must-exist) for the two sheet tag options.

### `Collection '…' does not exist` {#collection-does-not-exist}

On Qlik Sense Cloud, `--collectionid` names a collection that is not on the tenant. The run stops before it touches any app, with exit code `1`:

```
error: CLOUD CREATE THUMBNAILS 2: Collection '6547e7e0d0b3b0c1e4e0f1a2' does not exist on the Qlik Sense Cloud tenant. Check the --collectionid option.
```

`qscloud remove-sheet-icons` gives the same message, starting with `CLOUD REMOVE THUMBNAILS 3`. Before BSI 6.0.0 the message ended at `does not exist`, without naming the option.

**What to do:**

- **Check that it is the collection's id, not its name.** `Finance` is refused even when there is a collection with that name. `butler-sheet-icons qscloud list-collections` shows the id of each collection.
- **Check where the value is set.** It can come from the command line, from `BSI_QSCLOUD_CST_COLLECTION_ID` (`create-sheet-thumbnails`) or `BSI_QSCLOUD_RSI_COLLECTIONID` (`remove-sheet-icons`), or from a `.env` file in the folder the run starts from.

If the message shows nothing but spaces between the quotes, a script or a scheduler filled in the value from a variable that was empty. From BSI 6.0.0, such a value means that no collection is used.

### `Table data must not contain control characters` {#tab-in-a-table}

::: tip Fixed in 6.0.1
From 6.0.1 the table shows a space in place of a tab, and nothing stops.
:::

**Symptom:** on BSI 6.0.0 or earlier, `qscloud list-collections` lists nothing and exits with `1`:

```
error: LIST COLLECTIONS 3: Table data must not contain control characters.
```

[Interactive mode](/guide/interactive-mode) could stop with the same message, when it was about to show the summary of your answers.

**What causes it:** the name or description of one of the collections on the tenant contains a tab, or in interactive mode, one of your answers does. Tabs are hard to see, and often come along when text is pasted from a spreadsheet or a document. One such collection was enough to hide all the others.

**What to do:** upgrade. If you cannot, run `list-collections` with `--outputformat json`, which was never affected, or remove the tab from the collection's name or description in Qlik Cloud.

Only what the table shows has changed in 6.0.1. The JSON output has the text exactly as it is in Qlik Cloud, and an interactive run uses your answer as you gave it.

### `may still be owned by` or `NOT RESTORED` in the summary {#app-owner-not-restored}

Only with [`--change-app-owner`](/guide/concepts/app-owner-change) (QSEoW, BSI 5.4.0 or later). Butler Sheet Icons made the browser login user an app's owner and could not give the app back, even after three attempts. It stops the run there, so no further app has its owner changed:

```
error: QSEOW APP OWNER: App 2d3f... "Sales" may still be owned by ACME\joe: BSI could not give it back to ACME\anna after 3 attempts. Received error code: 500::Internal Server Error
error: QSEOW APP OWNER: To give it back by hand: In the QMC, open Apps, edit app 2d3f... and set its owner back to ACME\anna.
```

The summary lists every such app on a `NOT RESTORED` line. It is also printed after a second Ctrl-C or the shutdown time limit, when the run ended before it could give an app back.

**What to do:** in the QMC, under **Apps**, set each listed app's owner back to the owner the line names. If the login user owned objects in that app before the run, giving the app back moves them to the app's owner too; give them back as well, under **App objects**. The log lists them. See [If Butler Sheet Icons is killed](/guide/concepts/app-owner-change#if-killed).

### `NOT RETURNED` in the summary {#app-objects-not-returned}

Also only with `--change-app-owner`. The app was given back to its owner, but objects the browser login user owned in it before the run could not be given back to the login user, so they may now belong to the app's owner. The run stops here too.

**What to do:** in the QMC, under **App objects**, set the owner of each object the line names back to the login user. The log has each object's id. See [The login user's objects could not be given back](/guide/concepts/app-owner-change#not-returned).

### `Failed to update N of M sheet(s) in app <id>` {#failed-to-update-some-sheets}

One or more sheets in an app could not be updated, or their icons could not be removed.

From BSI 6.0.0, the app is reported as **partly done** if at least one of its other sheets was updated, and the run exits with `2`. If no sheet was, the app is reported as failed. Before 6.0.0 the app was always reported as failed, and the run exited with `1`.

```
CLOUD UPDATE SHEETS: Failed to update sheet 1 ('Sales overview', ID abc-123) in app 97089caf: Sheet is read-only
Failed to update 1 of 2 sheet(s) in app 97089caf
```

Every other sheet is still attempted first, and the engine session is always released.

**Reading the counts:** the number is of sheets Butler Sheet Icons **tried** to update. Sheets deliberately left alone — because you excluded them, or because no thumbnail was generated for them — are counted in neither figure. So "1 of 2" means two sheets were attempted and one failed, regardless of how many sheets the app has in total.

The per-sheet line names the sheet by title and ID, which is what you need to find it in Qlik Sense. The number is the sheet's position in the app, counting from 1.

**What to do:** open the named sheet. A read-only or published sheet cannot be updated by the account BSI is running as. See [App Access Issues](#app-access-issues).

### `Failed to create a thumbnail for N of M sheet(s) in app <id>` {#failed-to-create-a-thumbnail-for-some-sheets}

One or more sheets in an app could not be captured — most often because the sheet took longer to render than `--pagewait` allows. As with sheets that could not be updated, the app is reported as partly done, and the run exits with `2`, if its other sheets got their thumbnails (BSI 6.0.0 or later). Otherwise the app is reported as failed.

```
Failed to create a thumbnail for 1 of 9 sheet(s) in app a1b2c3d4-...
```

::: warning Requires BSI 5.0.0 or later
On Qlik Sense Enterprise on Windows, one uncapturable sheet used to discard the whole app — no thumbnails were uploaded and nothing changed, even for the eight sheets that captured fine. From 5.0.0 the sheets that were captured are uploaded and applied; only the one that failed keeps the icon it already had. Qlik Sense Cloud has always uploaded and applied the sheets that were captured; on that point the two platforms now match.
:::

This changes what such a QSEoW run leaves behind: it can now have applied new thumbnails to some sheets even though the run did not succeed. The run report lists the sheets that were updated, so the account of what changed is accurate rather than reporting zero for work that was done. A sheet that failed is never left pointing at an image that was not created — if it had a thumbnail before, it still points at that one.

::: tip An empty sheet no longer causes this — BSI 5.5.2 or later
A sheet with no objects on it shows Qlik Sense's "get started" placeholder rather than a sheet, and used to fail like this with `--includesheetpart` `1`, `2` or `3`, the log line ending in ``Waiting for selector `#grid-wrap` failed``. From 5.5.2 such a sheet is skipped instead, with the reason `no objects on the sheet`, and the app succeeds. See [Sheets that are always skipped](/guide/concepts/sheet-exclusion#sheets-that-are-always-skipped).
:::

On Qlik Sense Cloud this requires BSI 6.1.0 or later. Earlier versions deleted the images of earlier runs before they captured new ones, so a sheet that could not be captured was left with a broken thumbnail until a later run captured it. See [How thumbnails are replaced](/guide/configuration/qlik-sense-cloud#how-thumbnails-are-replaced).

**What to do:** find the sheet named in the per-sheet log line and work through the usual causes in order:

| Cause                                                 | What to try                                                          |
| ----------------------------------------------------- | ------------------------------------------------------------------- |
| The sheet takes longer to render than BSI waits       | Raise `--pagewait`; see [A thumbnail shows a loading screen](#thumbnail-shows-loading-screen) |
| The sheet is empty, broken, or errors in Sense itself | Open it in a browser as the same user BSI signs in as               |
| The whole app is affected, not one sheet              | This is usually authentication or the engine session, not the sheet |

From BSI 6.0.1, look at [the picture of the failed sheet](#picture-of-a-failed-sheet) first: it shows what the browser had on screen. If the log line quotes a message from Qlik Sense, see [`Qlik Sense showed an error message`](#sense-error-message).

### `Qlik Sense showed an error message instead of the app` {#sense-error-message}

::: warning Requires BSI 6.0.1 or later
Earlier versions did not notice the message. They either waited out the page timeout for every sheet and logged ``Waiting for selector `#grid-wrap` failed``, or used a picture of the error as the sheet's thumbnail and reported success.
:::

Butler Sheet Icons signed in, but Qlik Sense would not open the app. It showed a dialog instead, and the log quotes it:

```
error: QSEOW: qseowProcessApp: Qlik Sense showed an error message instead of the app: "An error occurred: Access is denied."
```

The text is Qlik Sense's own, in the language Qlik Sense uses for that account. `overview-before.png` in the app's image directory shows the dialog.

**What to do** depends on what Qlik Sense said:

| Qlik Sense says | What to check |
| --- | --- |
| Access is denied | Open the app in a browser, signed in as the account the run uses. An unpublished app can normally be opened only by its owner. On client-managed Qlik Sense, [`--change-app-owner`](/guide/concepts/app-owner-change) can help with that. An app that uses section access opens only for accounts [in its section access table](/guide/concepts/section-access#two-accounts). See also [App Access Issues](#app-access-issues). |
| You have too many sessions active in parallel | See ["Too many sessions active in parallel"](#too-many-sessions-active-in-parallel). |
| No available Qlik Sense engine was found | Check the app ID first: Qlik Sense says this about an app that does not exist, too. Then check that the Qlik Sense engine is running. |

**What happens to the run:**

- **Qlik Sense refuses the app.** The app fails before its first sheet is tried. Other apps in the run are still processed.
- **Qlik Sense refuses one sheet.** The message then says `instead of the sheet`. That sheet fails and its icon is left alone, while the other sheets get their thumbnails.
- **Qlik Sense refuses two sheets in a row with the same message.** The rest of the app's sheets are not tried, and the app counts as failed. Thumbnails created before that are still applied.

A picture of the error is never uploaded. A run that meets one ends with [exit code](/reference/commands#exit-codes) `1` or `2`, where earlier versions could end with `0`. A scheduled job may therefore start to report a problem that was there before the upgrade.

**If your sheets already have pictures of an error message as icons,** fix the cause and run the same command again. The icons are replaced.

The dialog has been confirmed on Qlik Sense Enterprise on Windows, May 2026 and November 2026. The same check runs on Qlik Sense Cloud, but has not been confirmed against an error there.

### `When sheet N failed, the browser was on …` {#picture-of-a-failed-sheet}

::: warning Requires BSI 6.0.1 or later
Earlier versions logged only the error.
:::

When a sheet cannot be captured, Butler Sheet Icons saves a picture of what the browser was showing, and logs the page's address and title:

```
warn: QSEOW APP: When sheet 3 failed, the browser was on https://sense.company.com/sense/app/a1b2c3d4-.../sheet/... (title "Qlik Analyze"). Saved a picture of it: ./img/qseow/a1b2c3d4-.../sheet-3-failed.png
```

**What to do:** open `sheet-<number>-failed.png` in the app's image directory. It helps most with a failure that does not come back when you run the command again.

- The number is the sheet's position in the app, counting from 1.
- The next run that tries the same sheet removes the old picture, so it always belongs to the latest attempt.
- The address is logged without its query string, which can hold sign-in details.

::: danger This picture is never blurred
It shows the whole browser window, also for sheets that you [blur](/guide/concepts/sheet-blurring). It is saved only on the computer that runs Butler Sheet Icons, and is never uploaded to Qlik Sense. Take care if you archive or share the image directory.
:::

### `Connection test to tenant ... returned a response with no user in it`

The Qlik Sense Cloud connection test reached something, but the response did not describe a user.

```text
Connection test to tenant mytenant.eu.qlikcloud.com returned a response with no user in it. Check that --tenanturl points at a Qlik Sense Cloud tenant and that --apikey is a valid, unexpired API key for it.
```

In earlier versions, the output was misleading:

```diff
- info: Connection to tenant mytenant.eu.qlikcloud.com successful.
- info:     Tenant ID : undefined
- info:     User name : undefined
- info:     User email: undefined
- info:     User ID   : undefined
+ Connection test to tenant mytenant.eu.qlikcloud.com returned a response with no user in it. Check that --tenanturl points at a Qlik Sense Cloud tenant and that --apikey is a valid, unexpired API key for it.
```

The run then failed later for reasons that looked unrelated.

**What to do:** verify `--tenanturl` points at a Qlik Sense Cloud tenant and that `--apikey` is valid and unexpired. See [QS Cloud Authentication Problems](#qs-cloud-authentication-problems).

### `getaddrinfo ENOTFOUND https` after the tenant checked out {#tenant-url-or-host-carries-a-scheme}

The run header confirmed the tenant with a green tick, and then the first app failed looking up a host called `https`:

```
  ✓ tenant            https://plabs.eu.qlikcloud.com
  ✓ app list          1 apps · 1 named
...
error: CLOUD APP: getaddrinfo ENOTFOUND https
```

This means `--tenanturl` (or, on Qlik Sense Enterprise on Windows, `--host`) was given with `https://` in front, on a version that did not accept it. The startup checks go over the REST API, which tolerated the scheme — hence the green tick — but the engine and browser then built an address of the form `wss://https://.../...`, and `https` is not a host any DNS server knows.

**What to do:** upgrade to BSI 5.1.0 or later, where the scheme is accepted and removed for you on both platforms — see [Tenant URL Format](/guide/configuration/qlik-sense-cloud#tenant-url-format) and [Server Connection Details](/guide/configuration/qseow#server-connection-details). On an earlier version, drop the `https://` and pass the host on its own.

::: warning Requires BSI 5.1.0 or later to paste a URL
From 5.1.0 a pasted URL is accepted, but only its host is used. A value carrying a **path**, a **port**, **credentials**, or a value that is **blank** is refused at startup with a message naming what to do instead — for example:

```text
error: option '--host <host>' argument 'https://sense.example.com/form/hub' is invalid. Enter the host on its own, for example "sense.example.com" - a path is not part of it. A virtual proxy prefix, if there is one, goes in --prefix.
```

Each of those parts has its own option — the ports are `--engineport`, `--qrsport` and `--port`; a virtual proxy prefix is `--prefix`; the logon and API users carry the credentials. An address with a user name and a password in it is not repeated in the message from BSI 6.1.0. Earlier versions printed it in full; see [If an earlier version printed a password](/reference/log-redaction#earlier-version-printed-a-password). A blank value most often comes from an empty `BSI_QSEOW_CST_HOST=` line in a `.env` file; the [interactive wizard](/guide/interactive-mode#before-anything-runs) can now repair such a value in place.
:::

### `Failed to upload N of M thumbnail image(s)`

Thumbnail images were generated but could not be uploaded, so **the app was left untouched** and its sheets keep the icons they already had.

On Qlik Sense Cloud:

```
CLOUD APP (stack): CloudError: Failed to upload 2 of 5 thumbnail image(s) to Qlik Sense Cloud app abc-123
```

On Qlik Sense Enterprise on Windows the message names the content library instead:

```
QSEOW: qseowProcessApp (stack): QseowError: Failed to upload 2 of 5 thumbnail image(s) to content library BSI thumbnails
```

::: warning Requires BSI 4.0.0 or later
In earlier versions the run carried on after a failed upload and repointed **every** sheet at an image that was not there, replacing working icons with broken ones — and reported no error. If apps are showing broken sheet icons from an earlier run, see "Repairing apps affected before upgrading" below.
:::

**What to do:**

1. **Your sheets are safe.** The sheets were not changed, so their existing icons are intact. There is no cleanup to do. On Qlik Sense Cloud this requires BSI 6.1.0 or later: earlier versions had already deleted the old images at this point, so the sheets have broken icons until a run succeeds.
2. **Read the lines immediately above**, prefixed `CLOUD UPLOAD 1` or `QSEOW UPLOAD 1`. Those name the underlying reason — that is where the actual cause is. Common ones are an image larger than the tenant or server accepts, a content library that does not exist or that the account cannot write to, and network interruptions. On Qlik Sense Cloud, versions before 6.1.0 could also run into [the limit on uploads per minute](/guide/configuration/qlik-sense-cloud#a-pause-in-the-log) in an app with many sheets.
3. **Fix the cause and re-run.** The command is safe to run again.

Every image is attempted before the run stops, so one failure does not hide the others — the count tells you how widespread the problem is.

#### Repairing apps affected before upgrading

If earlier runs left apps showing broken sheet icons, re-running `create-sheet-thumbnails` against those apps repairs them, once the upload problem itself is resolved. To clear the icons instead of regenerating them, use `qscloud remove-sheet-icons` — note this exists only for Qlik Sense Cloud.

### I piped the output to `head` and got a crash report {#crash-report-from-piping}

```bash
butler-sheet-icons browser list-available --channel stable | head -12
```

Until BSI 5.0.0 that left a `crash_dumps` folder behind, in whatever directory you were standing in, with a report saying `write EPIPE`.

Nothing had gone wrong. `head` stops reading once it has the lines you asked for, and the next line Butler Sheet Icons tried to print had nowhere to go. The same happened with a pager you quit early, and with `grep -m1`.

::: warning Requires BSI 5.0.0 or later
A closed output pipe is now an ordinary end to the run: no crash report, nothing printed, and your working directory is left as it was. The run exits with **141** rather than `1` — see [Exit code 141](/reference/commands#exit-code-141).
:::

**On an earlier version**, the dumps are harmless and safe to delete. Real failures are unaffected either way — a genuine error still writes a crash report, even when the output pipe has already closed. See [Crash Dump Files](/guide/advanced/crash-dumps#a-closed-output-pipe-is-not-a-crash).

### `Qlik Sense Cloud returned an unusable response` {#cloud-unusable-response}

Butler Sheet Icons asked your tenant for a list — your collections, the apps in a collection, or the apps on the tenant — and what came back was not a list.

```
Qlik Sense Cloud returned an unusable response for "collections": expected a list, got string
```

The last word is what arrived instead: `string` for an HTML page, `object` for an error document. If the tenant answered successfully but sent nothing at all, you get this instead:

```
Qlik Sense Cloud returned status 200 and an empty body for "collections", expected a list
```

::: warning Requires BSI 5.0.0 or later
Earlier versions failed with `TypeError: allCollections.map is not a function`, naming a variable inside Butler Sheet Icons. It did not say which request failed, which tenant answered, or what the tenant actually sent.
:::

The quoted part is the request that failed, which tells you what to look at:

| Request                  | What Butler Sheet Icons was asking for |
| ------------------------ | -------------------------------------- |
| `collections`            | The collections on your tenant         |
| `collections/<id>/items` | The contents of one collection         |
| `items?resourceType=app` | Every app on the tenant                |

**What to check:**

This message means the request **succeeded** — Qlik Cloud, or something standing in for it, answered with a normal success code — but what came back was not a list of anything. That narrows the cause considerably:

- **Something is answering instead of your tenant.** A proxy, gateway or corporate network that intercepts outbound traffic will happily return its own page with a 200. `got string` almost always means HTML arrived where JSON was expected. Try the same URL from the machine running Butler Sheet Icons and look at what comes back.
- **The tenant URL points somewhere that is not a Qlik Cloud tenant.** A typo in `--tenanturl` that still resolves to a real web server produces exactly this.
- **An empty body** usually means a gateway timed out and closed the response without content.

::: tip A rejected API key does **not** produce this message
Expired keys, missing scopes and wrong tenant names return proper HTTP error codes, and those are reported separately as a failed request naming the status. If you are chasing a permissions problem, that is the message to look for — not this one. See [QS Cloud Authentication Problems](#qs-cloud-authentication-problems).
:::

**An empty result is still an empty result.** A tenant with no collections, or a collection with no apps, is a normal answer and is treated as one. Only a reply Butler Sheet Icons cannot read is reported as a failure. That matters for scheduled jobs: a broken tenant can no longer look like a successful run that happened to have nothing to do.

**On Qlik Sense Enterprise on Windows** the equivalent message names the QRS instead, and means the same thing — something answered where the repository service was expected:

```
QRS returned an unusable response for "app/full": expected a list, got string
```

The quoted part is the QRS path that was asked for, in the same way as the Cloud paths above.

If what came back is a web page, such as the login page of a proxy on the way, the message shows how that page starts instead:

```
QRS returned an unusable response for "/contentlibrary?filter=(name%20eq%20'Butler%20sheet%20thumbnails')": expected JSON, got "<html> <head><title>Sign in</title></head> <body>…"
```

::: warning Requires BSI 6.2.0 or later
Earlier versions stopped with a fatal error and a [crash dump](/guide/advanced/crash-dumps) when the repository service's answer was a web page.
:::

### `Skipping collection item … as it claims to be an app but carries no app id`

An entry in an otherwise valid list claims to be an app but carries no app id. It is skipped with a warning and the other apps in the list are processed as normal:

```
warn: Skipping collection item 61b1c8e5f9d4a70001d4e5f6 as it claims to be an app but carries no app id
```

::: warning Requires BSI 5.0.0 or later
Previously such an entry either stopped the run outright or, worse, was carried forward as an app with no id and reported later as a failure that named nothing.
:::

**What to do:** that one app is missing from the run. The warning names the item so you can find it in the tenant. `warn: Skipping tenant item …` is the same thing when the apps were listed from the tenant rather than from a collection.

### `TypeError: Cannot read properties of undefined (reading 'rank')`

A single sheet missing its layout data caused the **whole app** to be abandoned before any thumbnail was created or removed. Every other sheet in that app was left untouched.

::: warning Requires BSI 4.0.0 or later
Fixed. Such sheets are now sorted to the end of the sheet list and processed like any other, so the app completes.
:::

Search your logs for `reading 'rank'` — that phrase is identical in every case. The text before it varies by platform and by how far the run had got:

| Platform              | Stage                         | Log line begins                       |
| --------------------- | ----------------------------- | ------------------------------------- |
| Qlik Sense Cloud      | Creating thumbnails           | `CLOUD APP (stack):`                  |
| Qlik Sense Cloud      | Applying thumbnails to sheets | `CLOUD UPDATE SHEETS (stack):`        |
| Qlik Sense Cloud      | Removing sheet icons          | `CLOUD REMOVE SHEET ICONS 1 (stack):` |
| Enterprise on Windows | Creating thumbnails           | `QSEOW: qseowProcessApp (stack):`     |
| Enterprise on Windows | Applying thumbnails to sheets | `QSEOW UPDATE SHEETS (stack):`        |

A closely related failure, `reading 'showCondition'`, is fixed by the same change and is worth searching for too. It struck slightly later — after thumbnails had been generated but before they were uploaded, so the work was still discarded.

**What to do:** upgrade and re-run. The affected apps should now complete.

**What causes it:** the sheet is missing its layout data — the part carrying its position in the app and its show condition. This comes from Qlik Sense rather than Butler Sheet Icons, and is uncommon. It has been seen with sheets that are partially created or partially deleted, and with sheets whose owner no longer exists. Such a sheet is now named in the log as it is processed, so you can still find it in Qlik Sense to repair or delete it.

**One consequence to be aware of:** sheet numbers come from this sort order, so in an app containing such a sheet the numbering can differ from before — see [Sheet exclusion](/guide/concepts/sheet-exclusion) and [Sheet blurring](/guide/concepts/sheet-blurring).

**Not covered by this fix:** a sheet missing its **title and description** — a different part of the sheet record — can still interrupt a run. That case is less common and is being addressed separately.

### The run failed — has anything changed in Qlik Sense?

An app is saved once, after all of its sheets have been dealt with. If the run fails before that save, **nothing about the app changes** and its sheets keep the icons they had. Re-running is a clean retry, not a resume. See [How it works](/guide/concepts/how-it-works#what-happens-at-each-step).

With [`--change-app-owner`](/guide/concepts/app-owner-change), the app's owner is changed and given back even when the app fails. A summary with no `NOT RESTORED` or `NOT RETURNED` line means every owner was put back. See [`NOT RESTORED` in the summary](#app-owner-not-restored) if there is one.

One exception, from BSI 5.0.0: if the app was captured but **one of its sheets could not be**, the sheets that succeeded are saved even though the run does not report success — see [`Failed to create a thumbnail for N of M sheet(s)`](#failed-to-create-a-thumbnail-for-some-sheets). Re-running is still a clean retry: every sheet is captured again from scratch.

### A thumbnail shows a loading screen instead of the sheet {#thumbnail-shows-loading-screen}

::: warning Requires BSI 5.0.0 or later
Earlier versions did not detect this, and reported such a run as a complete success.
:::

**Symptom:** a sheet's thumbnail is Qlik Sense's "opening the sheet" placeholder — a faint monitor icon, or an almost blank image — rather than a miniature of the sheet. The run itself reported success.

Butler Sheet Icons now says so while it happens:

```
Sheet 4 ('Regional sales') was still opening when its thumbnail was captured, so the image
shows Qlik Sense's loading screen rather than the sheet. It was uploaded and assigned anyway.
Raise --pagewait (currently 1) and run again.
```

**What causes it:** `--pagewait` is a **fixed wait, not a readiness check**. Butler Sheet Icons navigates to a sheet, waits that many seconds, and photographs whatever is on screen. How long a sheet takes to draw depends on its charts, the data volume, the server's load and the network — so the same value can be comfortably enough for one sheet and too short for the next. It is a race, and the sheets that lose it are not always the same ones from run to run.

**What to do:** raise `--pagewait`. The default is 5 seconds; if you have lowered it, or your sheets are heavy, raise it until the warning stops:

```bash
./butler-sheet-icons qseow create-sheet-thumbnails \
    --host sense.company.com \
    --appid a1b2c3d4-0000-4a1b-9c8d-000000000001 \
    --apiuserdir INTERNAL --apiuserid sa_api \
    --logonuserdir COMPANY --logonuserid svc_bsi --logonpwd password-here \
    --pagewait 15
```

The cost is run time, paid once per sheet: `--pagewait 15` over 40 sheets adds about seven minutes. Then run again — a rerun overwrites the affected thumbnails, and sheets that were captured correctly are simply recaptured. There is nothing to clean up.

**Checking the result:** `overview-after.png` in the image directory shows the app overview as Qlik Sense draws it once the run has finished, so a sheet whose thumbnail is a loading screen is obvious there. See [App overview screenshots](/guide/concepts/app-overview-screenshots).

### A chart shows an error message in the thumbnail but draws fine in Qlik Sense {#webgl-chart-shows-an-error}

Some Qlik Sense charts draw with **WebGL**, the browser's interface to the graphics card. The Network.qs extension is one example. Butler Sheet Icons starts its browser with the graphics card turned off, and the browser then offers no WebGL.

**Symptoms:**

- The thumbnail shows the chart's own error message where the chart should be. Network.qs, for example, says that the browser does not offer WebGL 2.
- The sheet looks right when a user opens it in Qlik Sense.
- The run reports success. The sheet was opened and captured, so from Butler Sheet Icons' side nothing failed.
- `--headless false` makes no difference. A visible browser window has the graphics card turned off too.

**Solution:** add `--browser-gpu true` to the run, or set `BSI_BROWSER_GPU=true`. Both require BSI 5.5.0 or later:

::: code-group

```powershell [PowerShell]
.\butler-sheet-icons.exe qseow create-sheet-thumbnails `
  --host sense.example.com `
  --appid <app-id> `
  --browser-gpu true
```

```bash [Bash]
./butler-sheet-icons qseow create-sheet-thumbnails \
  --host sense.example.com \
  --appid <app-id> \
  --browser-gpu true
```

:::

The same option exists on `qscloud create-sheet-thumbnails`. On a machine without a graphics card, the browser draws WebGL in software instead. That is slower, so if a chart is not finished in the thumbnail, raise `--pagewait`.

In the Docker image, from BSI 5.5.0, these charts appear [without the option](/guide/advanced/docker#webgl-charts).

To find out beforehand whether a machine can draw such charts, run [`browser check --browser-gpu true`](/reference/browser#check-webgl). See also [The graphics card is off by default](/guide/concepts/browser-management#the-graphics-card-is-off-by-default).

## Authentication Issues

### Every sheet's thumbnail is a picture of the login screen {#thumbnails-show-the-login-screen}

::: warning Requires BSI 5.0.0 or later
This is the description of a problem that earlier versions did not catch. Before 5.0.0 a failed sign-in was not detected: Butler Sheet Icons photographed the login page once per sheet, uploaded those images as thumbnails, and reported the run as **successful**. If you are on an earlier version and see login-screen thumbnails, that is the cause.
:::

**Symptom:** an app's sheets all show a picture of a Qlik Sense login form instead of a miniature of the sheet, and the run that produced them reported success.

From 5.0.0 this cannot happen: Butler Sheet Icons checks that the sign-in actually worked, and **stops before it uploads anything** if the browser is still on the login page. The run fails at startup with a message naming what it expected. On Qlik Sense Enterprise on Windows:

```text
QSEOW APP: not authenticated after submitting the credentials and waiting for navigation. The login form's username field (#username-input) is still on the page, so the browser is on the login screen. Continuing would capture that screen as though it were a sheet. Check the username and password supplied to BSI, and that the login page is the form this strategy expects.
```

On Qlik Sense Cloud the message is the same, naming that platform's field (`[id="1-email"]`) instead.

**What to check:**

| Cause                                                 | What to look at                                                                                      |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Wrong or expired credentials                          | The user id and password BSI is given, including the user directory on Windows                       |
| Password change or account lockout                    | A common cause of a job that worked for months and then stopped                                      |
| The account cannot open the app in a browser          | Sign in manually as that same user and open the app                                                  |
| The virtual proxy expects something other than a form | A proxy set up for header or certificate authentication does not present the form BSI types into — see [QSEoW Authentication Problems](#qseow-authentication-problems) |

**If some apps already have login-screen thumbnails**, they were produced by a run that failed this way before 5.0.0. Fix the sign-in problem and run Butler Sheet Icons again — the thumbnails are simply overwritten, with nothing to clean up first. There is no way to find them automatically after the fact, so it is worth checking any app whose thumbnails were last generated by a run nobody watched.

#### If you use `--skip-login` on Qlik Sense Cloud {#skip-login-not-signed-in}

`--skip-login` tells Butler Sheet Icons that the browser profile it uses is already signed in, so it should not enter credentials. If that is not true — most often because the session it relied on has expired — the result before 5.0.0 was the same silent failure. That case is now checked too:

```text
CLOUD APP: not authenticated after opening the app with --skip-login. The login form's username field ([id="1-email"]) is still on the page, so the browser is on the login screen. Continuing would capture that screen as though it were a sheet. The session --skip-login relies on is not signed in. Sign in to Qlik Sense Cloud in the browser profile BSI uses, or drop --skip-login and supply credentials.
```

Sign in again in the browser profile Butler Sheet Icons uses, or stop passing `--skip-login` and let BSI sign in itself.

From 5.3.0, `--logonuserid` and `--logonpwd` are not needed alongside `--skip-login`, and `BSI_QSCLOUD_CST_SKIP_LOGIN=false` turns skip-login off rather than on — see [SSO Environments](/guide/configuration/qlik-sense-cloud#sso-environments).

From 6.0.0, they must not be given alongside it. If one is, the run stops before it connects to the tenant:

```text
error: CLOUD CREATE THUMBNAILS 2: CLOUD: --skip-login is set, so nothing is typed into a login page, but --logonpwd (BSI_QSCLOUD_CST_LOGON_PWD) is set as well. Remove it - from the command line, the environment and any .env file - or drop --skip-login.
```

See [Logon credentials are refused alongside `--skip-login`](/guide/configuration/qlik-sense-cloud#skip-login-refuses-logon-credentials) for where a leftover one can hide.

On Qlik Sense Enterprise on Windows, `--skip-login` means something related: the virtual proxy signs the browser in with Windows authentication. See [Windows Authentication: `--skip-login`](/guide/configuration/qseow#skip-login).

### "Too many sessions active in parallel" {#too-many-sessions-active-in-parallel}

**Symptom:** on client-managed Qlik Sense, a run fails. From BSI 6.0.1, [the log quotes Qlik Sense's own message](#sense-error-message):

```
error: QSEOW: qseowProcessApp: Qlik Sense showed an error message instead of the app: "An error occurred: You cannot access Qlik Sense because you have too many sessions active in parallel."
```

Earlier versions log this instead:

```
error: QSEOW: qseowProcessApp: Waiting for selector `#grid-wrap` failed
       [caused by: Waiting failed: 90000ms exceeded]
```

The older message names a selector and says nothing about sessions, which sends most people looking at the browser or the sheet. Two facts identify it quickly:

- **The run's own screenshots show the real error.** Open `loginpage-1.png` or `overview-before.png` in the image directory. When this is the cause, the page shows a Qlik Sense dialog reading _"You cannot access Qlik Sense because you have too many sessions active in parallel."_
- **The APIs stay healthy.** The repository API and the hub keep answering normally while the web client is unusable, so "Qlik Sense is up" does not rule this out. Only the browser-driven part of a run is affected — a [dry run](/guide/concepts/dry-run), which opens no browser, still works.

**What causes it:** each run signs in to the Qlik Sense web UI, and every signed-in session counts against the logon user's parallel-session limit. Sessions that are not released stay alive until Qlik Sense times them out.

::: tip Fixed in 5.0.0: failed runs used to strand their session
Before 5.0.0 the logout only ran when a run succeeded, so a run that failed partway through left its session alive until it timed out. That made the problem self-reinforcing — one failed run brought the next one closer to the limit. Runs now log out on both paths.
:::

**If you are already in this state:** sessions are released when they time out, which is governed by the Qlik Sense proxy's session-inactivity setting. If you cannot wait, restarting the Qlik Sense Engine and Proxy services clears them. A low current session count does not always mean the limit has stopped being enforced.

**Reducing the pressure:**

- **Watch the per-app cost.** A thumbnail run signs in once per app, plus a second time per app when `--capture-overview-after` is on (its default). Over a large tag or collection that is a lot of sessions in a short window; `--capture-overview-after false` halves it. See [App overview screenshots](/guide/concepts/app-overview-screenshots).
- **Give the runs their own account.** A dedicated service account for `--logonuserid` keeps a failed run from locking a human out of Qlik Sense, and makes the session count attributable. It also means that a run that [cannot reach port 4243](/guide/configuration/qseow#signing-out-fallback), and so signs its account out everywhere, signs out no person.

### A run signs you out of Qlik Sense in your own browser {#run-signs-you-out}

**Symptom:** while a QSEoW thumbnail run is going, or just after it, the hub or app you have open in your browser asks you to log in again. The run uses the account you are signed in with as its logon user, on the same virtual proxy.

**Cause:** the run's sign-out ended your session as well. Qlik Sense's normal logout ends every session a user has on a virtual proxy. Butler Sheet Icons avoids that by ending only its own session through the proxy service API on port 4243, and uses the normal logout only when it cannot:

- **Butler Sheet Icons 5.5.2 or earlier** always used the normal logout.
- **Port 4243 on the Qlik Sense server cannot be reached** from the machine that runs Butler Sheet Icons. The run's log then has a line starting `QSEOW: Could not reach the Qlik Sense proxy API`.

**Fix:** upgrade to 5.6.0 or later, and let that machine reach port 4243, or set `--qpsport` if the proxy API listens elsewhere. If you cannot open the port, give the runs their own account or their own virtual proxy. The log lines and both workarounds are in [Signing out at the end of a run](/guide/configuration/qseow#signing-out).

### QS Cloud Authentication Problems {#qs-cloud-authentication-problems}

**Symptoms:**

- Login failures
- "Invalid credentials" errors
- Stuck on login page, or [thumbnails that show the login screen](#thumbnails-show-the-login-screen)

::: tip Not every tenant problem is a credentials problem
`Qlik Sense Cloud returned an unusable response` means the request **succeeded** and returned something that was not a list — typically a proxy or gateway answering instead of your tenant. A rejected API key produces an HTTP error code instead. See [that message](#cloud-unusable-response).
:::

**Solutions:**

1. **Verify Credentials**:

   ```bash
   # Test credentials manually by logging in through web browser
   # Ensure no special characters need escaping
   ```

2. **Check API Key**:

   ```bash
   # Verify API key hasn't expired
   # Test API key with a simple curl request
   curl -H "Authorization: Bearer YOUR_API_KEY" \
        "https://your-tenant.qlikcloud.com/api/v1/users/me"
   ```

3. **MFA/SSO Issues**:

   ```bash
   # Try --skip-login for SSO environments
   --skip-login

   # For MFA, ensure you're using app passwords where available
   ```

### QSEoW Authentication Problems

**Symptoms:**

- Certificate errors
- "Access denied" messages
- Connection timeouts
- A sign-in that leaves the browser on the login page — see [thumbnails that show the login screen](#thumbnails-show-the-login-screen)
- `net::ERR_INVALID_AUTH_CREDENTIALS` — see [The run fails on Windows but works from macOS](#windows-invalid-auth-credentials)
- `no login form on the page`, or a run with `--skip-login` that stops — see [`--skip-login` stops the run](#qseow-skip-login-errors)
- A run with `--login-method session` that stops — see [`--login-method session` stops the run](#qseow-session-login-errors)

**Solutions:**

1. **Certificate Issues**:

   ```bash
   # Verify certificate files exist and have correct permissions
   ls -la cert/

   # Re-export certificates from QMC if needed
   # Ensure certificates haven't expired
   ```

   If the error says `unable to verify the first certificate`, the run uses `--rejectUnauthorized true` and does not know who issued the server's certificate. See [Trust the certificate that Qlik Sense made itself](/guide/configuration/qseow#trust-qlik-sense-certificate).

2. **User Directory Issues**:

   ```bash
   # Verify user directory names are correct
   --apiuserdir "Internal"    # Note the quotes for spaces
   --logonuserdir "DOMAIN"    # Match exactly as shown in QMC
   ```

3. **Virtual Proxy Configuration**:

   Butler Sheet Icons signs in through the Qlik Sense login page, so it needs a virtual proxy that
   serves that page to every visitor. `--prefix` names which proxy to use:

   ```bash
   --prefix form
   ```

   **The prefix is not the fix on its own** — what matters is the proxy's **Windows authentication
   pattern**. See [The run fails on Windows but works from macOS](#windows-invalid-auth-credentials),
   which is where this shows up in practice.

### The run fails on Windows but works from macOS {#windows-invalid-auth-credentials}

A run that works from macOS or Linux can fail from Windows with an authentication error, using the same
command, the same credentials and the same Qlik Sense server. The cause is a Qlik Sense virtual proxy
setting — not Butler Sheet Icons, the network, or the credentials.

**Symptoms:**

```
error: QSEOW: qseowProcessApp: net::ERR_INVALID_AUTH_CREDENTIALS at https://sense.example.com/sense/app/ded8d27d-…
error: QSEOW PROCESS APP: Failed to process app ded8d27d-…: net::ERR_INVALID_AUTH_CREDENTIALS at https://sense.example.com/sense/app/ded8d27d-…
error: Failed to process 1 of 1 app(s)
```

The part to search for is `ERR_INVALID_AUTH_CREDENTIALS`.

Everything before this point succeeds, which is what makes it confusing. The log will already have shown
that Butler Sheet Icons connected, opened the app, read its name and counted its sheets:

```
info: Created session to server sense.example.com, engine version is 12.2759.8
info: Opened app ded8d27d-…
info: App name: "Employee salaries"
info: Number of sheets in app: 1
info: Browser setup complete. Launching browser...
```

Those steps use the certificates from `--certfile` and `--certkeyfile`, and they are working. It is only
the **browser** that cannot get in.

::: tip Older versions print more
The output above is from BSI 5.0.0 onwards. Up to and including 4.1.0 the first line reads
`QSEOW: qseowProcessApp (stack): Error: net::ERR_INVALID_AUTH_CREDENTIALS …` and is followed by a long
stack trace. Same failure, reported more noisily — the stack moved to `--loglevel debug`.
:::

**Why it happens on Windows and not on macOS:**

Butler Sheet Icons signs in the way a person does: it opens a browser, waits for the login page, and types
the user name and password from `--logonuserdir`, `--logonuserid` and `--logonpwd`.

A virtual proxy does not always serve that login page. Each one has a setting called **Windows
authentication pattern**, which Qlik Sense matches against the **User-Agent** the browser sends — the text
in which a browser states what it is and which operating system it runs on. The default value is the word
`Windows`.

```mermaid
flowchart TD
    Start([Browser requests a sheet]) --> UA{"User-Agent matches the proxy's<br/>Windows authentication pattern?"}
    UA -->|"No — macOS, Linux"| Forms["/internal_forms_authentication/<br/>the login page"]
    UA -->|"Yes — Windows"| NTLM["/internal_windows_authentication<br/>NTLM"]
    Forms --> OK([BSI types the credentials and works])
    NTLM --> Fail([ERR_INVALID_AUTH_CREDENTIALS])
```

A browser running on Windows announces itself with a User-Agent containing `Windows NT`. That matches the
default pattern, so Qlik Sense decides this visitor should use Windows authentication and sends the
browser to NTLM instead of the login page:

| Butler Sheet Icons runs on | User-Agent contains           | Qlik Sense sends the browser to                |
| -------------------------- | ----------------------------- | ---------------------------------------------- |
| macOS                      | `Macintosh; Intel Mac OS X`   | `/internal_forms_authentication/` — login page |
| Linux                      | `X11; Linux x86_64`           | `/internal_forms_authentication/` — login page |
| Windows                    | `Windows NT 10.0; Win64; x64` | `/internal_windows_authentication` — NTLM      |

Without `--skip-login`, Butler Sheet Icons expects the login page and has no use for NTLM. The browser it
runs has no window and no way to ask anyone for credentials, so Windows offers whatever account the
machine is signed in as — or nothing, for a server outside the local intranet zone. If Qlik Sense does not
accept that, the browser has nothing else to offer, and it gives up.

From BSI 5.3.0 the message says so itself, and names both ways out:

```text
QSEOW APP: the browser could not sign in at https://sense.example.com/sense/app/ded8d27d-... (ERR_INVALID_AUTH_CREDENTIALS). The virtual proxy asked for Windows authentication instead of serving its login form. Qlik Sense decides this from the browser's User-Agent, and a browser on Windows matches the default pattern. Use --prefix with a virtual proxy whose Windows authentication pattern does not match (the convention is 'Form'), or, if the Windows account running Butler Sheet Icons can open the app in Qlik Sense, use --skip-login or --login-method skip.
```

**Solutions:**

There are two, and which one fits depends on the account you want the thumbnails rendered as.

- **The account running Butler Sheet Icons can open the apps** — for example, it runs on a Sense node as a
  domain account with access. Let the virtual proxy sign the browser in with Windows authentication: add
  `--skip-login` and leave out the logon options. Requires BSI 5.3.0 or later; see
  [Windows Authentication: `--skip-login`](/guide/configuration/qseow#skip-login).
- **The thumbnails should be rendered as a specific Sense user**, typed in with `--logonuserdir`,
  `--logonuserid` and `--logonpwd`. Use a virtual proxy that always serves the login page, as below.

For the second, run Butler Sheet Icons against a virtual proxy whose **Windows authentication pattern**
cannot match a browser. The convention is to set it to `Form`, because no browser's User-Agent contains
that word, so every visitor is given the login page.

::: warning Use a separate virtual proxy — do not change your existing one
Changing the pattern on the virtual proxy your users log in through will **turn off Windows single sign-on
for all of them**. They will get a login page instead of being signed in automatically.

Create a virtual proxy for Butler Sheet Icons instead, and leave the one your users rely on alone.
:::

In the QMC:

1. Go to **Virtual proxies** and create a new one, or select an existing one used only for this purpose.
2. Under **IDENTIFICATION**, give it a **Prefix**. Any valid prefix will do — the name has no meaning to
   Butler Sheet Icons. The examples here use `form`.
3. Under **AUTHENTICATION**, set **Windows authentication pattern** to `Form`.
   <!-- A QMC screenshot of this field would help here; it is easy to miss among the other
        AUTHENTICATION settings. -->
4. Leave **Authentication method** as `Ticket`. This is **not** the setting that needs changing — a proxy
   that already says `Ticket` can still send Windows users to NTLM, because the pattern is what decides.
5. Link the virtual proxy to your proxy service, and apply the changes.

Then tell Butler Sheet Icons to use it:

```
--prefix form
```

or as an environment variable:

```
BSI_QSEOW_CST_PREFIX=form
```

::: warning The prefix is not the fix
`--prefix form` on its own changes nothing. A virtual proxy called `form` whose **Windows authentication
pattern** is still `Windows` fails in exactly the same way. The pattern is what matters; the prefix just
tells Butler Sheet Icons which proxy to use.
:::

::: tip Slashes around the prefix are ignored — BSI 5.0.0 or later
Write it as `form`, `/form` or `/form/` — all three name the same virtual proxy and all three work.

Up to and including 4.1.0 they did not. A prefix written with the leading slash it has in the browser
address bar produced a doubled separator in the URL (`https://sense.example.com//form/sense/app/…`),
which logged in perfectly well and then failed about ninety seconds later with
`Waiting for selector '#qv-page-container' failed` — an error naming a page element rather than the
prefix that caused it. On 4.1.0 or earlier, write the prefix without slashes.
:::

**Checking a virtual proxy without running Butler Sheet Icons:**

You can ask the server directly which login it would offer. The important part is to send a Windows
User-Agent — otherwise the tool you test with gets the login page regardless, and the test tells you
nothing.

Replace the host, the prefix and the app ID with your own. Omit the `/form` part to test the default
virtual proxy.

::: code-group

```powershell [PowerShell]
curl.exe -sk -o NUL -D - -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" `
  "https://sense.example.com/form/sense/app/ded8d27d-…"
```

```bash [Bash]
curl -sk -o /dev/null -D - -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" \
  "https://sense.example.com/form/sense/app/ded8d27d-…"
```

:::

Read the `Location:` line in the reply:

| `Location` contains               | Meaning                                                                 |
| --------------------------------- | ----------------------------------------------------------------------- |
| `internal_forms_authentication`   | The login page. Butler Sheet Icons will work through this proxy.        |
| `internal_windows_authentication` | Windows authentication. Without `--skip-login`, Butler Sheet Icons will fail with `ERR_INVALID_AUTH_CREDENTIALS`; with it (5.3.0 or later), the run signs in as the account running BSI. |

On Windows use `curl.exe` rather than `curl` — in PowerShell, `curl` is an alias for something else and
does not accept these options.

**What this means in general:**

Without `--skip-login`, Butler Sheet Icons expects the Qlik Sense login page, so it needs a virtual proxy
that serves that page to every visitor — on every platform. It only becomes visible on Windows, because
that is the only platform where the default pattern matches.

Up to and including 5.2.x there was no alternative: Butler Sheet Icons could not use Windows
authentication at all, not from a domain-joined machine and not with a correct domain account. From 5.3.0,
`--skip-login` is the alternative for runs that should sign in as the Windows account running them.

### `--skip-login` stops the run (QSEoW) {#qseow-skip-login-errors}

::: warning Requires BSI 5.3.0 or later
These messages come from `qseow create-sheet-thumbnails --skip-login`, added in 5.3.0, and from the check
for a missing login form that came with it. See
[Windows Authentication: `--skip-login`](/guide/configuration/qseow#skip-login) for what the option needs.
:::

Each of these stops the run at the first app at the latest, before anything is captured or uploaded.

With [`--login-method skip`](/guide/configuration/qseow#login-method-session), which does the same as `--skip-login`, the messages name that option instead. In BSI 5.6.0 they said `--skip-login` either way.

**The virtual proxy served its login page anyway:**

```text
QSEOW APP: not authenticated after opening the app with --skip-login. The login form's username field (#username-input) is still on the page, so the browser is on the login screen. Continuing would capture that screen as though it were a sheet. The virtual proxy served its login form instead of signing the browser in. Its Windows authentication pattern does not match this browser's User-Agent, or it is not set up for Windows authentication. Use --prefix with a virtual proxy that signs Windows users in, or drop --skip-login and supply credentials.
```

Expected if Butler Sheet Icons runs on macOS or Linux, or if `--prefix` names a virtual proxy whose
Windows authentication pattern is `Form`.

**Qlik Sense refused the Windows account.** This arrives in one of two ways, and both name the account:

```text
QSEOW APP: the browser could not sign in at https://sense.example.com/sense/app/ded8d27d-... (ERR_INVALID_AUTH_CREDENTIALS). With --skip-login the virtual proxy signs the browser in with Windows authentication, as the Windows account running Butler Sheet Icons (ACME\svc-bsi), and it was refused. Check that this account can open the app in Qlik Sense, and that it is the account you expect.
```

```text
QSEOW APP: not signed in with --skip-login: opening https://sense.example.com/sense/app/ded8d27d-... ended on HTTP 401 Unauthorized at https://sense.example.com/internal_windows_authentication/?targetId=... - not the app, and not a login page. With --skip-login the virtual proxy signs the browser in with Windows authentication, as the Windows account running Butler Sheet Icons (ACME\svc-bsi), and it was not accepted. Check that this account can open the app in Qlik Sense, and that it is the account you expect.
```

A scheduled task runs as the account it is configured with, not as the person who created it — check
which account that is before anything else. Any other HTTP error the app address ends on stops the run
the same way, with the status and the address the browser ended up at: an error page is never taken for
a signed-in one just because it has no login form.

**Logon credentials alongside `--skip-login`:**

```text
error: QSEOW CREATE THUMBNAILS 2: QSEOW: --skip-login is set, so nothing is typed into a login page, but --logonpwd (BSI_QSEOW_CST_LOGON_PWD) is set as well. Remove it - from the command line, the environment and any .env file - or drop --skip-login.
```

Remove them from the command line **and** the environment — a shared `.env` file is the usual place a
leftover password hides. Unlike the others here, this one stops the run before it connects to anything.

**No login form, and no `--skip-login`.** Up to and including 5.2.x this stopped with
`No element found for selector: #username-input`. It now says which page the browser was on:

```text
QSEOW APP: no login form on the page - the username field (#username-input) is not on https://sense.example.com/sense/app/ded8d27d-... (title "Sales dashboard"), so there is nothing to type the credentials into. If that page is the app itself, the browser is already signed in - a virtual proxy using Windows authentication does that - and --skip-login or --login-method skip, without --logonuserdir, --logonuserid and --logonpwd, is how to run against it.
```

If the title is your app's name, this is the situation `--skip-login` exists for. If the page was an HTTP
error, the message gives the status instead of that advice. A 400 is the common one — Qlik Sense answers
400 when the host name in `--host` is not in the virtual proxy's host allow list:

```text
QSEOW APP: no login form on the page - the username field (#username-input) is not on https://sense.example.com/sense/app/ded8d27d-... (no title), so there is nothing to type the credentials into. Opening https://sense.example.com/sense/app/ded8d27d-... ended on HTTP 400 Bad Request - not the app, and not a login page. One known cause: Qlik Sense answers 400 when the host name in the address ("sense.example.com", from --host) is not in the virtual proxy's host allow list. Compare --host with that list in the QMC, or with the name on the server's certificate.
```

### `--login-method session` stops the run (QSEoW) {#qseow-session-login-errors}

::: warning Requires BSI 5.6.0 or later
These messages come from `qseow create-sheet-thumbnails --login-method session`, added in 5.6.0. See
[Signing in without a password](/guide/configuration/qseow#login-method-session) for what the method needs.
:::

A password, a missing user or a clash with `--skip-login` stops the run before it connects to anything; those
messages are in [Rules for the options](/guide/configuration/qseow#login-method-session-rules). The ones below
come when an app signs in. Each fails that app before any sheet is captured or uploaded, and if a session was
made, it is ended again. The run goes on to the next app, and ends by reporting how many apps failed.

**The virtual proxy authenticates by header:**

```text
QSEOW: virtual proxy "header" authenticates with HeaderStaticUserDirectory, which wants its header on every request, so a session made through the proxy API cannot sign the browser in there. Use --prefix with a virtual proxy that uses ticket, JWT or another method, or use --login-method form.
```

Point `--prefix` at another virtual proxy. Nothing was created on the server.

**No virtual proxy has the prefix:**

```text
QSEOW: No virtual proxy in QRS has the prefix "frm" (from --prefix), so there is no proxy to make a session for. Check --prefix against the virtual proxies in the QMC.
```

**Several virtual proxies share the prefix, and differ:**

```text
QSEOW: 2 virtual proxies have the prefix "form", with different session cookie names or authentication methods, so Butler Sheet Icons cannot tell which one the browser will go through. Give the virtual proxy BSI uses a prefix of its own.
```

This happens on a site with more than one proxy service, where each has its own virtual proxy with the same
prefix. When they agree on the session cookie name and the authentication method, it does not matter which one
the browser goes through, and the run carries on.

**The user has no access pass:**

```text
QSEOW APP: not signed in with --login-method session: the proxy accepted the session, but Qlik Sense says ACME\svc_thumbnails has no access pass. Give ACME\svc_thumbnails an access pass under License management in the QMC, or use a user who has one, then run again.
```

**Port 4243 cannot be reached:**

```text
QSEOW APP: Could not make a Qlik Sense session for ACME\svc_thumbnails through the proxy API at sense.example.com:4243: connect ECONNREFUSED 10.0.0.10:4243. Allow this machine to reach port 4243 on the Qlik Sense server, or set --qpsport if the proxy API listens on another port.
```

Unlike [signing out](/guide/configuration/qseow#signing-out-fallback), signing in has no fallback: without the
proxy service API there is no session. Check the port as shown in
[Why it needs port 4243](/guide/configuration/qseow#signing-out-port).

**The proxy service API did not answer in time:**

```text
QSEOW APP: Could not make a Qlik Sense session for ACME\svc_thumbnails through the proxy API at sense.example.com:4243: No answer from sense.example.com:4243 within 10 s. The proxy API did not answer in time. If the Qlik Sense server is busy, run again; if port 4243 is blocked rather than slow, allow this machine to reach it, or set --qpsport if the proxy API listens on another port.
```

The proxy may have made the session even though its answer never arrived, so Butler Sheet Icons asks it to end
that session, by its id, before it gives up on the app. If the server is so busy that it handles that request
before the one that made the session, the session stays until the virtual proxy's inactivity timeout.

**The proxy refused to make the session:**

```text
QSEOW APP: The Qlik Sense proxy API at sense.example.com:4243 did not make a session for ACME\svc_thumbnails: HTTP 403. Check that the client certificate is the one this Qlik Sense site trusts, and that virtual proxy "form" is linked to the proxy on sense.example.com.
```

**The browser ended up on the login page:**

```text
QSEOW APP: not signed in with --login-method session: the browser is on the login page, so virtual proxy "form" did not find the session in the X-Qlik-Session-form cookie. Check that virtual proxy "form" is linked to the proxy on sense.example.com, and that its session cookie name in the QMC is X-Qlik-Session-form.
```

The usual cause is a `--host` that is not the proxy node the virtual proxy is linked to, or a proxy that sends
the browser on to a different host name.

**The virtual proxy's settings could not be read.** This is a warning, and the run goes on:

```text
warn: QSEOW: Could not read virtual proxy "form" from QRS, to find its session cookie name and authentication method: <reason>. Using the conventional cookie name X-Qlik-Session-form. If the browser is turned away, check that the API user may read virtual proxies in QRS.
```

`<reason>` is the error the repository service gave. Butler Sheet Icons then uses the usual cookie name, `X-Qlik-Session` or `X-Qlik-Session-<prefix>`. If the
virtual proxy's cookie has another name, the browser ends up on the login page as above. Give the API user
the right to read virtual proxies, or use an API user who has it, such as `INTERNAL\sa_api`.

## Configuration Issues

### Qlik Sense release not recognised {#wrong-qseow-version}

::: warning Requires BSI 6.3.0 or later
Earlier versions don't ask the server which release it runs, and don't show these messages.
:::

These are warnings, and the run goes on. The release only matters for the last way Butler Sheet Icons has to sign out, so the thumbnails are created as usual. See [What the version is used for](/reference/supported-versions#what-the-version-is-used-for).

**The server did not say which release it runs:**

```text
warn: QSEOW: Could not find out which Qlik Sense release the server runs: no answer within 5 seconds. The run goes on as if it were 2026-Nov. To name the release yourself, use --sense-version.
```

The server did not answer in time, refused the question, or gave an answer without a usable version number. The message says which. Butler Sheet Icons then assumes the newest release it knows. If your server runs another one, name it with `--sense-version`.

**The server is newer than Butler Sheet Icons knows:**

```text
warn: QSEOW: The server's repository build 31.99.0.0 is newer than the Qlik Sense releases this version of Butler Sheet Icons knows. The run goes on as if it were 2026-Nov, the newest one it knows.
```

Qlik Sense has probably been upgraded to a release that came out after your version of Butler Sheet Icons. Check whether there is a newer version of Butler Sheet Icons.

**Several releases fit:**

```text
warn: QSEOW: The server's repository build 31.20.1.0 can be one of several Qlik Sense releases: 2022-Nov, 2023-Feb, 2023-May. The run goes on as if it were 2023-May. To name the release yourself, use --sense-version.
```

Butler Sheet Icons can't tell the releases from November 2022 to May 2023 apart. Name yours with `--sense-version`, and this part of the warning goes away. From BSI 6.4.0 the same warning goes on to say that all three are [past their support](#sense-release-past-support), and that part stays.

**A value that is not accepted** stops the run before it starts. The accepted values are in the [`--sense-version` row of the QSEoW reference](/reference/qseow#options).

### Qlik Sense release past its support {#sense-release-past-support}

::: warning Requires BSI 6.4.0 or later
Earlier versions don't show this warning.
:::

Butler Sheet Icons supports a Qlik Sense release for 24 months, as Qlik does. See [How long a release is supported](/reference/supported-versions#support-window). After that, each run gives one warning near the start, also on a [dry run](/guide/concepts/dry-run). The run goes on as before, and the exit code is the same. With `--outputformat json`, the warning is in the log and not in the report.

What to do depends on how the warning starts.

**The server runs an old release:**

```text
warn: QSEOW: The server runs Qlik Sense 2023-Nov, which is past its support. Butler Sheet Icons supports a Qlik Sense release for 24 months, as Qlik does, and for this one that ended on 2025-11-14. The run goes on, but a coming major version of Butler Sheet Icons will not accept this release. To be ready for that, upgrade Qlik Sense to a release that is still supported.
```

Butler Sheet Icons asked the server which release it runs. Plan an upgrade of Qlik Sense.

**An old release is named in your settings:**

```text
warn: QSEOW: --sense-version or BSI_QSEOW_CST_SENSE_VERSION names Qlik Sense 2023-Nov, which is past its support. Butler Sheet Icons supports a Qlik Sense release for 24 months, as Qlik does, and for this one that ended on 2025-11-14. The run goes on, but a coming major version of Butler Sheet Icons will not accept this release. If the server runs a newer release, leave out the option and the variable, and Butler Sheet Icons asks the server. If it doesn't, upgrade Qlik Sense to a release that is still supported.
```

**Your server may be newer than this.** You named the release, so the server was not asked. An old name is easily left behind in a script or an `.env` file when Qlik Sense is upgraded.

Remove `--sense-version` from your scripts, and `BSI_QSEOW_CST_SENSE_VERSION` from your environment or `.env` file. Butler Sheet Icons then asks the server. If there is still a warning, now starting with "The server runs", the server really is that old.

**The date in the warning is still to come:** the clock of the computer that runs Butler Sheet Icons is wrong. Set it right, and the warning goes away.

There is no option that turns only this warning off. `--loglevel error` hides it, and all other warnings too.

### Content Library Issues (QSEoW)

**Symptoms:**

- "Content library not found" errors
- Upload failures
- Permission denied errors

**Solutions:**

1. **Create Content Library**:

   ```bash
   # Library must exist before running BSI
   # Create in QMC → Content Libraries
   # Default name: "Butler sheet thumbnails"
   ```

2. **Check Permissions**:

   ```bash
   # Ensure API user has write access to content library
   # Verify library path is accessible
   ```

3. **Use Custom Library**:
   ```bash
   --contentlibrary "My Custom Library"
   ```

### App Access Issues {#app-access-issues}

**Symptoms:**

- "App not found" errors
- "Access denied" for specific apps
- Empty app lists

**Solutions:**

1. **Verify App IDs**:

   ```bash
   # Double-check app ID format (GUID)
   # Ensure app exists and is accessible
   ```

2. **Check Permissions**:

   ```bash
   # QS Cloud: Verify user has access to app
   # QSEoW: Check app security rules
   ```

3. **Publication Status** (QS Cloud):
   ```bash
   # For published apps, exclude published/public sheets
   --exclude-sheet-status published public
   ```

4. **The log quotes `Access is denied` from Qlik Sense**: see [`Qlik Sense showed an error message`](#sense-error-message).

5. **App owned by someone else** (QSEoW): [`--change-app-owner`](/guide/concepts/app-owner-change) makes the browser login user each app's owner while it is processed, then gives the app back. Read its [side effects](/guide/concepts/app-owner-change#side-effects) first.

### QS Cloud Access Denied Example

When trying to update public or published sheets in a published QS Cloud app, you'll see an error like this:

![QS Cloud Access Denied](/images/qscloud-access-denied.png "Access denied error when updating protected sheets in QS Cloud")

**Solution**: Use the `--exclude-sheet-status public published` option for published apps.

## Browser Issues

Browser-related problems are among the most common issues when using Butler Sheet Icons. This section covers comprehensive troubleshooting for browser management and operation.

### Browser Installation Problems

**Symptoms:**

- "Browser not found" errors
- Download failures during installation
- Installation timeouts
- 404 errors when downloading browsers

**Solutions:**

1. **Check Internet Connectivity**:

   ```bash
   # Test basic connectivity
   ping google.com

   # Test HTTPS connectivity
   curl -I https://edgedl.me.gvt1.com
   ```

2. **Manual Browser Installation**:

   ```bash
   # List what browsers are available for download
   butler-sheet-icons browser list-available --browser chrome

   # Install browser manually
   butler-sheet-icons browser install --browser chrome

   # Try a different browser version if one fails
   butler-sheet-icons browser install --browser chrome --browser-version 120.0.6099.109
   ```

3. **Proxy Configuration Issues**:

   ```bash
   # For corporate networks, set proxy environment variables
   # Windows (PowerShell):
   $env:http_proxy='http://username:password@proxy.company.com:8080'
   $env:https_proxy='http://username:password@proxy.company.com:8080'

   # macOS/Linux:
   export http_proxy='http://username:password@proxy.company.com:8080'
   export https_proxy='http://username:password@proxy.company.com:8080'
   ```

4. **Disk Space Issues**:

   ```bash
   # Check available disk space (browsers are 100-200MB each)
   # Windows:
   dir C:\Users\%USERNAME%\.cache\puppeteer

   # macOS/Linux:
   du -sh ~/.cache/puppeteer
   df -h ~/.cache

   # Clean up old installations if needed
   butler-sheet-icons browser uninstall-all
   ```

5. **Chrome Version Availability**:

   ```bash
   # Some older Chrome versions are no longer available
   # Check what's available:
   butler-sheet-icons browser list-available --browser chrome --channel stable

   # Try a newer version if installation fails
   butler-sheet-icons browser install --browser chrome --browser-version latest
   ```

### Browser Commands Fail on a Machine Without Internet Access

**Symptoms:**

- `browser list-available` reports that `versionhistory.googleapis.com` could not be reached
- `browser install` reports that the requested version "cannot be downloaded"
- On BSI versions before 4.0.0, `browser list-available` instead printed a raw stack trace such as `TypeError: Cannot read properties of undefined (reading 'status')`, with line numbers from inside the BSI binary

**Cause:**

Some of the `browser` commands need internet access, and the rest do not:

| Command                               | Needs internet?                                 |
| ------------------------------------- | ----------------------------------------------- |
| `browser check`                       | No                                              |
| `browser list-installed`              | No                                              |
| `browser uninstall` / `uninstall-all` | No                                              |
| `browser list-available`              | Yes, for Chrome                                 |
| `browser install`                     | Only if it has to download or look up a version |

On an air-gapped server, or one behind a proxy that blocks outbound HTTPS, the commands that need internet access will fail. This is expected behaviour, not a fault in BSI.

::: warning `browser install` used to fail here even when the browser was present
Before 5.0.0, `browser install` checked that the build could be **downloaded** before it looked at what was already on the machine — so on an offline server it reported that a browser sitting right there on disk `cannot be downloaded`, and pointed at `browser list-available`, which needs internet access too.

From 5.0.0 the cache is checked first, so confirming a staged browser works on the air-gapped machine itself. Two conditions have to hold: the build must already be staged for this machine, and `--browser-version` must be one that needs no lookup — `recommended` (the default) or an exact full build id. See [Installing a browser that is already there](/reference/browser#install-already-present).
:::

**Solutions:**

1. **See what is already available locally** — this works offline:

   ```bash
   butler-sheet-icons browser list-installed
   ```

2. **Prepare the machine while it still has connectivity**:

   ```bash
   # Run once on a connected machine; the browser is cached and reused afterwards.
   # Leave --browser-version at its default: "recommended" is a fixed build that
   # needs no lookup, so later runs work offline. "latest" resolves to whatever is
   # newest that day, which is not what the offline machine will ask for.
   butler-sheet-icons browser install --browser chrome
   ```

   From 5.0.0 you can re-run the same command on the offline machine to confirm the browser is really there — it checks the cache before the network, and reports `is already installed at ...` without downloading anything.

3. **Or point BSI at a browser installed by other means** — no download and no internet access needed. On Windows Server, Microsoft Edge is usually already there:

   ::: code-group

   ```powershell [PowerShell]
   butler-sheet-icons qseow create-sheet-thumbnails `
     --browser-executable-path 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe' ...
   ```

   ```bash [Bash]
   butler-sheet-icons qseow create-sheet-thumbnails \
     --browser-executable-path "/usr/bin/chromium-browser" ...
   ```

   :::

   ::: warning Requires BSI 5.0.0 or later
   `--browser-executable-path` and `BSI_BROWSER_EXECUTABLE_PATH` were added in 5.0.0. In earlier versions use `PUPPETEER_EXECUTABLE_PATH` instead, which is still supported — see [`--browser-executable-path` is set but no such file exists](#browser-executable-path-missing) for how the two differ. Both take a full path to the browser program.
   :::

4. **If a proxy is in the way**, and the service is reachable but answers with an error, BSI reports the HTTP status instead (for example `403`). That points at proxy rules rather than missing connectivity — see [Proxy Configuration](/guide/advanced/proxy).

Creating thumbnails itself does not need internet access once a browser is available locally. For the full picture, see [Which browser commands need internet access?](/guide/concepts/browser-detection-and-environment-variables#which-browser-commands-need-internet-access).

If you staged a browser on the machine and BSI still tries to download one, it has rejected what you copied — see [A cached browser was rejected](#a-cached-browser-was-rejected) for the message it printed and what each one means.

To confirm a staged browser is genuinely usable on the offline machine — the right
platform, readable by this account, and able to start — run
[`browser check`](/reference/browser#check). It makes no network requests.

### The run hangs after "Launching browser..." {#the-run-hangs-after-launching-browser}

**Symptoms:**

- The last line in the log is `Browser setup complete. Launching browser...`, then nothing at all for minutes
- A scheduled run appears to have frozen, but eventually completes normally
- It happened once and would not reproduce the next day
- Several servers were affected on the same night

Starting the browser normally takes a second or two. When it takes minutes instead, the run is not damaged — the thumbnails are created normally once the browser finally starts. It is the waiting that is the problem.

::: warning Requires BSI 5.0.0 or later
From 5.0.0 the silence is followed by an explanation. Earlier versions gave no indication of what happened, which is what made this so hard to diagnose:

```
warning: QSEOW: Browser launch took 1500s, longer than the 30s launch timeout allows for.
         The extra time went into starting the browser process, which no timeout covers.
warning: QSEOW: On Windows this is typically antivirus or endpoint protection scanning a
         browser executable it has not seen before. Excluding the Butler Sheet Icons browser
         cache directory from real-time scanning avoids it.
```

Each is a single line in the log; they are wrapped here to fit. The prefix names the stage the run was in and differs between commands.
:::

[`browser check`](/reference/browser#check) reports a slow launch as a warning while
still passing, so a server that is merely slow today can be found before it starts
failing intermittently.

**What is actually happening:**

Butler Sheet Icons asks the operating system to start the browser, and the operating system does not come back. This is not the browser being slow — it is the request to start it being held.

On Windows the usual reason is security software inspecting the browser program before it is allowed to run. Butler Sheet Icons downloads its own copy of Chrome, so the first run after a browser download presents the scanner with a program it has never seen before. Some products send such a file away to be analysed and hold it until an answer comes back. If that lookup is slow — or the machine's route to the vendor's service is blocked — the wait can be extremely long.

Two things follow, and both are recognisable:

- **It typically strikes once, then disappears.** Once the file has been examined and accepted, later runs start normally. A failure that will not reproduce the next morning is characteristic of this, and does not mean it was imagined.
- **It can affect several machines at once**, if they share a security policy and all download the same new browser version around the same time.

**Solutions:**

1. **Exclude the browser cache directory from real-time scanning.** This is the directory Butler Sheet Icons downloads its browsers into, and where that is depends on how you run it:

   | How you run it        | Directory to exclude                                                |
   | --------------------- | ------------------------------------------------------------------- |
   | Standalone build      | `browser-cache`, next to `butler-sheet-icons.exe`                   |
   | From Node.js          | `.cache\puppeteer` in the home directory of the account running BSI |
   | A directory you chose | Whatever `--browser-cache-dir` or `BSI_BROWSER_CACHE_DIR` names     |

   Check the log if you are not sure — Butler Sheet Icons names the directory it used whenever it is not the last of these. See [Browser Cache Directory](/guide/advanced/browser-cache-directory).

   Your security team will normally be the ones to make this change. It is a routine exclusion: the directory holds only browsers that Butler Sheet Icons downloaded itself from Google's official distribution point.

2. **If an exclusion is not possible**, take the first-sight scan out of the scheduled run. After upgrading Butler Sheet Icons or changing the browser version, start a run by hand once and let it complete. The scan then happens while somebody is watching, rather than in the middle of the night.

**If the browser never starts at all:**

Where the wait ends in failure rather than success, the log says so directly:

```
error: QSEOW: The browser did not become ready within 30s. It was started but never reported
       a debugging endpoint - usually a browser build that cannot run on this machine, or
       security software holding it at startup.
```

Same family of problem, but the browser failed rather than merely being slow. If the exclusion above does not resolve it, the browser build in use may be one that cannot run on this machine — try the build Butler Sheet Icons is tested with:

```bash
--browser-version recommended
```

See [Choosing a browser build](/guide/concepts/browser-management#choosing-a-browser-build).

### Browser Runtime Crashes

**Symptoms:**

- Sudden browser termination during execution
- "Browser disconnected" errors
- Memory-related errors
- Browser hangs or becomes unresponsive

**Solutions:**

1. **Memory Management**:

   ```bash
   # Use headless mode to reduce memory usage (default)
   --headless true

   # Increase page wait time to reduce load
   --pagewait 10

   # Process fewer apps at once
   # Split large collections into smaller batches
   ```

2. **Browser Selection and Versions**:

   ```bash
   # Thumbnails are rendered with Chrome only
   --browser chrome

   # Use specific stable browser version
   butler-sheet-icons browser install --browser chrome --browser-version 121.0.6167.85
   --browser chrome --browser-version 121.0.6167.85

   # List installed browsers to verify
   butler-sheet-icons browser list-installed
   ```

3. **System Resource Monitoring**:

   ```bash
   # Monitor system resources during execution
   # Windows: Task Manager
   # macOS: Activity Monitor
   # Linux: htop or top

   # Ensure sufficient RAM (2GB+ recommended)
   # Ensure sufficient CPU availability
   ```

4. **Clean Browser Cache**:
   ```bash
   # Remove and reinstall browsers
   butler-sheet-icons browser uninstall-all
   butler-sheet-icons browser install --browser chrome
   butler-sheet-icons browser list-installed
   ```

### Browser Login and Navigation Issues

**Symptoms:**

- Browser opens but doesn't navigate properly
- Login page loads but credentials aren't entered
- Stuck on intermediate pages
- JavaScript errors in browser console

::: tip On QSEoW, check the virtual proxy first
If the login page never appears at all — rather than appearing and being ignored — the virtual proxy may
be serving Windows authentication instead. That fails with `net::ERR_INVALID_AUTH_CREDENTIALS`, and only
when Butler Sheet Icons runs on Windows. See
[The run fails on Windows but works from macOS](#windows-invalid-auth-credentials).
:::

**Solutions:**

1. **Use Non-Headless Mode for Debugging**:

   ```bash
   # See what's actually happening in the browser
   butler-sheet-icons qscloud create-sheet-icons \
     --headless false \
     --loglevel debug \
     --tenanturl mytenant.eu.qlikcloud.com \
     --apikey $API_KEY \
     --logonuserid user@company.com \
     --logonpwd password \
     --appid 12345678-1234-1234-1234-123456789012
   ```

2. **Page Wait Time Adjustment**:

   ```bash
   # Increase wait time for slow-loading pages
   --pagewait 15

   # Some networks or servers may be slower
   # Increase gradually until pages load completely
   ```

3. **Browser Compatibility Testing**:

   ```bash
   # Watch the run in a visible browser
   butler-sheet-icons qscloud create-sheet-icons --browser chrome --headless false ...
   ```

4. **SSO and Login Page Issues**:

   ```bash
   # For QS Cloud with SSO, try skipping login page
   --skip-login

   # This bypasses the standard login page
   # Use only if your organization has SSO that auto-redirects
   ```

### Browser Version Compatibility

**Symptoms:**

- Login works but app navigation fails
- JavaScript errors in verbose logging
- Features don't work as expected
- Screenshots are blank or corrupted

**Solutions:**

1. **Use Recommended Browser Versions**:

   ```bash
   # Check what versions have been tested
   butler-sheet-icons browser list-available --browser chrome --channel stable

   # Install a well-tested version
   butler-sheet-icons browser install --browser chrome --browser-version 121.0.6167.85
   ```

2. **Test Multiple Browser Versions**:

   ```bash
   # Install multiple versions for testing
   butler-sheet-icons browser install --browser chrome --browser-version 121.0.6167.85
   butler-sheet-icons browser install --browser chrome --browser-version 120.0.6099.109

   # Test each version
   butler-sheet-icons qscloud create-sheet-icons --browser chrome --browser-version 121.0.6167.85 ...
   butler-sheet-icons qscloud create-sheet-icons --browser chrome --browser-version 120.0.6099.109 ...
   ```

3. **Try a different Chrome build**:

   ```bash
   # If one Chrome build has issues, install and use another
   butler-sheet-icons browser install --browser chrome --browser-version 120.0.6099.109
   butler-sheet-icons qscloud create-sheet-icons --browser chrome --browser-version 120.0.6099.109 ...
   ```

   Another browser is not an alternative here — Chrome is the only browser Butler Sheet Icons can use. See [Supported Browsers](/guide/concepts/browser-management#supported-browsers).

### Browser Cache and Permissions

**Symptoms:**

- "Permission denied" errors
- Cannot write to browser cache directory
- Browser installation appears to succeed but browser not found

**Solutions:**

1. **Check Cache Directory Permissions**:

   ```bash
   # Windows: Check folder permissions in File Explorer
   # Right-click on C:\Users\%USERNAME%\.cache → Properties → Security

   # macOS/Linux: Check directory permissions
   ls -la ~/.cache/
   ls -la ~/.cache/puppeteer/

   # Ensure user has read/write access
   chmod 755 ~/.cache/puppeteer/
   ```

2. **Manual Cache Directory Creation**:

   ```bash
   # Create cache directory if it doesn't exist
   # Windows:
   mkdir %USERPROFILE%\.cache\puppeteer

   # macOS/Linux:
   mkdir -p ~/.cache/puppeteer
   ```

3. **Alternative Cache Location**:

   Put the browser cache somewhere the account running Butler Sheet Icons can write to:

   ::: code-group

   ```powershell [PowerShell]
   $env:BSI_BROWSER_CACHE_DIR = 'D:\qlik\butler-sheet-icons\browsers'
   ```

   ```bash [Bash]
   export BSI_BROWSER_CACHE_DIR='/opt/butler-sheet-icons/browsers'
   ```

   :::

   ::: warning Requires BSI 5.0.0 or later
   `BSI_BROWSER_CACHE_DIR` and `--browser-cache-dir` were added in 5.0.0. In earlier versions the cache location was fixed, and `PUPPETEER_CACHE_DIR` was ignored.
   :::

   This is also the fix when a scheduled task cannot find the browser you installed by hand — the two accounts have different home directories. See [Browser Cache Directory](/guide/advanced/browser-cache-directory).

### `--browser-executable-path` is set but no such file exists {#browser-executable-path-missing}

::: warning Requires BSI 5.0.0 or later
`--browser-executable-path` and `BSI_BROWSER_EXECUTABLE_PATH` were added in 5.0.0.
:::

**Symptoms:**

- The run stops immediately with the message below
- No browser is downloaded, and no thumbnails are produced

```
--browser-executable-path is set to "D:\browsers\chrome.exe" but no such file exists on this
machine. Butler Sheet Icons will not fall back to downloading a browser when an executable path
has been given explicitly. Correct the path, or remove the option to let Butler Sheet Icons find
a browser itself.
```

**Cause:**

The path you gave does not name a file on this machine. Common reasons are a typo, a path that is correct on a different server, a drive that is not mounted under the account running a scheduled task, or a browser that has since been uninstalled or moved by an update.

**This refusal is deliberate.** Naming a browser through a BSI option states what you want to happen, so BSI does not quietly download a different browser instead — that substitution is exactly the surprise a change-controlled environment cannot tolerate, and on an air-gapped machine it would fail anyway, reported as something unrelated.

**Solutions:**

1. **Check the path exists, as the account that runs BSI.** A scheduled task often runs as a different account from the one you tested with:

   ::: code-group

   ```powershell [PowerShell]
   Test-Path 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
   ```

   ```bash [Bash]
   test -x "/usr/bin/chromium-browser" && echo ok
   ```

   :::

   The path must name the browser **program itself**, not the folder containing it.

2. **Remove the option** to let BSI find a browser itself — it then falls back to the cache, and to downloading one.

3. **If you meant it to be optional, use `PUPPETEER_EXECUTABLE_PATH` instead.** That one is a hint rather than a promise: when the file is missing BSI warns and carries on looking.

   ```
   warn: PUPPETEER_EXECUTABLE_PATH is set to "D:\browsers\chrome.exe" but file does not exist
   ```

An empty value counts as "not set", so `BSI_BROWSER_EXECUTABLE_PATH=` in a unit file does not trigger this. See [Browser detection order](/guide/concepts/browser-detection-and-environment-variables#browser-you-named).

[`browser check`](/reference/browser#check) reports this before a thumbnail run
starts, and also shows that the browser cache is not consulted at all while the path
is set but missing — so staging a browser into the cache will not help until the path
is corrected or removed.

### A cached browser was rejected {#a-cached-browser-was-rejected}

::: warning Requires BSI 5.0.0 or later
These messages were added in 5.0.0. In earlier versions the same situations produced no message at all: the browser was accepted, the log said which browser was being used, and the run failed later with an error that named none of this.

The two messages about a browser that is there but may not be run were added in 6.1.0. Before that, such a browser was accepted, and the run failed when it was started.
:::

**Symptoms:**

- You staged a browser on the machine, but BSI tries to download one anyway
- The run fails on a server with no internet access, after a warning about the browser cache
- `browser list-installed` shows a build, but BSI does not use it

**Cause:**

A cached browser has to pass four checks before BSI will use it — the right browser, built for this operating system, with a browser program that is present and can be started, and matching the build that `--browser-version` resolved to. See [Cached browser](/guide/concepts/browser-detection-and-environment-variables#cached-browser).

When no cached browser passes, BSI reports the check that stopped it. The messages below are the ones you will see.

#### The cache came from a different operating system

```
Found 1 cached chrome build(s), but none built for this machine (platform "win64").
Cached chrome builds are for: mac_arm. A browser cache copied from a machine with a
different operating system cannot be used.
Browser cache directory: C:\butler-sheet-icons\browser-cache
```

This is the most common mistake when staging a browser for a server with no internet access, because the connected machine is usually an administrator's Mac or Windows laptop while the target is a Windows Server running Qlik Sense.

**A browser cache only works on the operating system it was downloaded for.** A cache prepared on macOS cannot be used on Windows, and neither can be used on Linux.

The message names both sides: the platform this machine needs, and the platforms the cached builds were built for. The names are the ones the browser download service uses:

| Name        | Operating system       |
| ----------- | ---------------------- |
| `win64`     | 64-bit Windows         |
| `win32`     | 32-bit Windows         |
| `mac_arm`   | macOS on Apple Silicon |
| `mac`       | macOS on Intel         |
| `linux`     | 64-bit Linux           |
| `linux_arm` | Linux on ARM           |

Two combinations are **not** a mismatch, because the machine can run the build even though the names differ. BSI accepts both without a warning:

- A **32-bit Windows** (`win32`) build on **64-bit Windows** (`win64`)
- An **Intel macOS** (`mac`) build on **Apple Silicon** (`mac_arm`), which runs through Rosetta. This assumes Rosetta is installed, as it normally is; if it is not, the browser will fail to start.

Everything else must match. In particular, no Windows build runs on Linux or macOS, and no 64-bit build runs on a 32-bit or ARM host.

**Solution:** download the browser again on a machine running the same operating system as the target, and copy that cache across instead. On a machine with internet access, simply let BSI download a browser itself.

#### The cache is incomplete

```
Found 1 cached chrome build(s) for this machine, but none has a usable executable. The
cache directory may be incomplete - for example copied without the browser binary, or
left behind by a failed install.
Browser cache directory: C:\butler-sheet-icons\browser-cache
```

The cache folder is there and looks right, but the browser program inside it is missing. This usually means the copy did not include everything, or that an earlier download was interrupted.

**Solution:** delete the incomplete folder and copy or download the browser again.

If you are copying from another machine, **make sure your archiving tool includes hidden files** — several skip them by default, and one of the files BSI needs is hidden.

To check a copy, list the installed browsers and then confirm the browser program is really present in the folder shown:

```bash
butler-sheet-icons browser list-installed
```

That command prints the installation folder for each cached build. Note that it lists a build whether or not the browser program inside it survived the copy, so seeing the build listed is **not** by itself proof that the copy is complete — open the folder and confirm the browser program is there.

#### The browser lost its execute permission {#browser-lost-execute-permission}

```
Found 1 cached chrome build(s) for this machine whose browser executable is not marked as
executable, so it cannot be started: 157.0.8103.50. This happens when a browser cache is
copied with a tool that drops file permissions - PowerShell's Compress-Archive and several
zip tools do. Copy the cache again with tar, which keeps permissions, or restore them in
place with: chmod -R a+x "/opt/bsi/browser-cache". Browser cache directory:
/opt/bsi/browser-cache
```

This happens on Linux and macOS, with BSI 6.1.0 or later. The browser program is there, but the file has lost its _execute_ permission on the way, and without it the operating system refuses to start the program.

**Solution:** restore the permission, with the command that the message prints:

```bash
chmod -R a+x "/opt/bsi/browser-cache"
```

Then run [`browser check`](/reference/browser#check) to see that the browser starts. If you copy the cache again later, pack it with `tar`, which keeps permissions.

`browser install` does not download a new browser over one that is already in the cache. It stops with the same explanation:

```
The cached chrome 157.0.8103.50 at /opt/bsi/browser-cache/chrome/linux-157.0.8103.50 cannot
be started: its browser executable is not marked as executable.
```

#### This account is not allowed to run the browser {#account-may-not-run-browser}

```
Found 1 cached chrome build(s) for this machine whose browser executable this account is not
allowed to run: 157.0.8103.50. Check who owns the file and who may run it, and whether its
disk is mounted with the noexec option, which stops every program on it. Browser cache
directory: /opt/bsi/browser-cache
```

This happens on Linux and macOS, with BSI 6.1.0 or later. The browser program has an execute permission, and the operating system still does not let this account run it. There are two reasons for that:

- **The permission is for somebody else.** The browser was installed by an administrator, for example, and BSI runs as a service account.
- **The disk is mounted with the `noexec` option.** No program on such a disk can be started, whatever the permissions of its file say.

**Solution:** look at the owner and the permissions of the browser program first. [`browser check`](/reference/browser#check) prints the command, with the full path filled in:

```bash
ls -l "/opt/bsi/browser-cache/chrome/linux-157.0.8103.50/chrome-linux64/chrome"
```

If the account that runs BSI may not run the file, give it permission to read and run the files in the browser cache. If it may, look at the disk. On Linux, this shows its options:

```bash
findmnt --target "/opt/bsi/browser-cache/chrome/linux-157.0.8103.50/chrome-linux64/chrome"
```

If `noexec` is among them, keep the browser cache on another disk, and point BSI at it with `--browser-cache-dir` or `BSI_BROWSER_CACHE_DIR`.

#### Another browser build in the cache works

An upgrade can leave two builds in the cache: the old one, which works, and the new one, which was copied in without its permission. After either of the two messages above, BSI then names the build it needs, and the one you could use until the copy is repaired:

```
This run needs --browser-version "recommended" (build 157.0.8103.50). Other cached chrome
builds that this machine can run: 156.0.8078.47. Set --browser-version to one of those build
ids to use it instead.
```

It does not use the other build unless you tell it to.

#### The requested browser version is not the one you have

```
No cached chrome build matches --browser-version "recommended" (build 138.0.7204.94).
Cached chrome builds that this machine can run: 131.0.6778.204. Set --browser-version to
one of those build ids to use it instead.
Butler Sheet Icons will now try to download chrome 138.0.7204.94, which needs internet
access. On a machine without internet access this will fail.
```

The build BSI was asked for is not the one in the cache. On a machine with internet access this is only a warning: the requested build is downloaded and the run continues. On a machine without internet access the download cannot succeed, so the run fails.

The message names the version **as you set it**, with the exact build it resolved to in brackets. You will see a bracketed build even if you never set `--browser-version` at all: the default, `recommended`, is a name for one specific build that BSI ships with, and that build is what gets looked for in the cache.

**Solution:** set `--browser-version` to one of the build ids the message lists, which uses the browser you already have:

```bash
butler-sheet-icons browser list-installed
```

The alternative is to stage the exact build it asked for.

::: tip Version keywords are not wildcards
`recommended`, `stable` and `latest` each resolve to **one specific build** before the cache is searched. Switching from one keyword to another will not make BSI accept a build it already rejected — it will simply look for a different specific build. Only an exact build id from the list in the message is guaranteed to match what you have. See [Choosing a browser build](/guide/concepts/browser-management#choosing-a-browser-build).
:::

#### What has not changed

- A healthy cache behaves exactly as before, with no new messages. A single unusable folder sitting beside a working browser is ignored quietly.
- A browser named with `--browser-executable-path` / `BSI_BROWSER_EXECUTABLE_PATH`, or with `PUPPETEER_EXECUTABLE_PATH`, is used as-is and is not subject to these checks.
- Where the browser cache lives, and how to change it with `--browser-cache-dir` or `BSI_BROWSER_CACHE_DIR`, is unchanged — see [Browser Cache Directory](/guide/advanced/browser-cache-directory).

#### Finding out before the run fails

[`browser check`](/reference/browser#check) reports every one of the situations above without
contacting Qlik Sense, naming the directory, the builds in it, and this machine's platform. It is
the quickest way to confirm a staged browser is usable.

### Platform-Specific Browser Issues

#### Windows Issues

**Symptoms:**

- Windows Defender blocks browser download
- Antivirus software quarantines browser files
- Permission errors on system directories
- A run that sits for minutes after `Launching browser...`

**Solutions:**

```bash
# Temporarily disable real-time protection during installation
# Or add BSI cache directory to exclusions in Windows Defender

# Run PowerShell as Administrator if needed for first installation
# Check if corporate policies block browser downloads
```

Excluding the browser cache directory from real-time scanning is the durable fix, and it also resolves a run that appears to hang at start-up — see [The run hangs after "Launching browser..."](#the-run-hangs-after-launching-browser). Which directory to exclude depends on how you run Butler Sheet Icons; see [Browser Cache Directory](/guide/advanced/browser-cache-directory).

#### macOS Issues

**Symptoms:**

- "App is damaged" security warnings
- Gatekeeper blocks browser execution
- Permission denied in user cache directory

**Solutions:**

```bash
# Allow app in System Preferences → Security & Privacy
# BSI binaries are notarized, but browsers might trigger warnings

# Check cache directory permissions
sudo chown -R $USER ~/.cache/

# If needed, allow browser in Privacy settings
```

#### Linux Issues

**Symptoms:**

- Missing system dependencies for browser operation
- Library compatibility issues
- Display issues in headless mode

**Solutions:**

```bash
# Install required dependencies (Ubuntu/Debian):
sudo apt-get update
sudo apt-get install -y wget gnupg ca-certificates

# For Chrome dependencies:
sudo apt-get install -y libxss1 libappindicator1 libindicator7

# Check DISPLAY variable if running remotely
echo $DISPLAY
```

### Browser Diagnostic Commands

Use these commands to diagnose browser-related issues:

```bash
# Can this machine take screenshots at all? Start here.
butler-sheet-icons browser check

# Check current browser installation status
butler-sheet-icons browser list-installed

# Verify what Chrome builds are available for download
butler-sheet-icons browser list-available

# Test browser installation
butler-sheet-icons browser install --loglevel debug

# Clean and reinstall
butler-sheet-icons browser uninstall-all
butler-sheet-icons browser install

# Test basic browser functionality with visible mode
butler-sheet-icons qscloud create-sheet-icons \
  --headless false \
  --loglevel verbose \
  --pagewait 10 \
  --browser chrome \
  --tenanturl mytenant.eu.qlikcloud.com \
  --apikey $API_KEY \
  --logonuserid user@company.com \
  --logonpwd password \
  --appid 12345678-1234-1234-1234-123456789012
```

### Advanced Browser Troubleshooting

For complex browser issues, try these advanced troubleshooting steps:

1. **Enable Verbose Browser Logging**:

   ```bash
   # Use silly log level to see all browser communication
   --loglevel silly

   # This will show all WebSocket traffic and browser events
   ```

2. **Test with Minimal Configuration**:

   ```bash
   # Strip down to minimal options to isolate the issue
   butler-sheet-icons qscloud create-sheet-icons \
     --tenanturl mytenant.eu.qlikcloud.com \
     --apikey $API_KEY \
     --logonuserid user@company.com \
     --logonpwd password \
     --appid 12345678-1234-1234-1234-123456789012 \
     --headless false \
     --loglevel debug
   ```

3. **Browser Process Monitoring**:

   ```bash
   # Monitor browser processes during execution
   # Windows: tasklist | findstr chrome
   # macOS/Linux: ps aux | grep chrome

   # Check if browser processes are being terminated unexpectedly
   ```

For more information about browser management, see the [Browser Management Guide](/guide/concepts/browser-management) and [Browser Management Examples](/examples/browser-management).

## Network Issues

### Connection Timeouts

**Symptoms:**

- "Connection timeout" errors
- Slow response times
- Intermittent failures

**Solutions:**

1. **Increase Timeouts**:

   ```bash
   # Increase page wait time
   --pagewait 15

   # For slow networks, use longer waits
   ```

2. **Network Configuration**:

   ```bash
   # Check firewall rules for QSEoW ports
   # 4242 (QRS), 4747 (Engine), 4243 (Proxy API), 443/80 (Web)

   # Test network connectivity
   telnet qlik-server.company.com 443
   ```

### The connection to Qlik Sense drops in the middle of a run {#engine-session-dropped-mid-run}

Butler Sheet Icons holds one connection to the Qlik Sense engine open for as long as it is working on an
app. If that connection is lost part-way through — the app has ten sheets and the connection dies at
sheet three — it cannot finish that app.

**Symptoms:**

```
warning: CLOUD PROCESS APP: The engine session to Qlik Sense Cloud tenant your-tenant.eu.qlikcloud.com
         was closed from the other end, code 1006. Whatever is still using this session will fail
         from here on.
error:   CLOUD APP: Lost the engine session while processing app 5838acc6-… at sheet 3, abandoning
         the remaining sheets: Not connected (websocket closed with code 1006)
```

Each is a single line in the log; they are wrapped here to fit. The prefix names the stage the run was in
and differs between commands.

Three things are worth knowing about this output:

- **The `warning` appears when the connection drops, which can be well before anything fails.** Taking a
  screenshot of a sheet takes 25–40 seconds, and Butler Sheet Icons does not talk to the engine while it
  waits for the browser. The connection can therefore be gone for some time before the next request
  discovers it.
- **The number after `code` is why the connection ended**, as reported by the network layer. **If you
  report this problem, include that line** — it is the single most useful piece of information for
  diagnosing it.
- **Sheets after the failure point are not listed as failures.** They were never attempted.

**What happens to the app:**

- Sheets whose thumbnails were already produced **are** uploaded and applied.
- The remaining sheets **keep the icons they already had**. Nothing is blanked or replaced with a broken
  image.
- The app is reported as failed and the run exits non-zero, so a scheduled task shows it as failed.

Re-running Butler Sheet Icons for that app is safe, and is the right response.

**What the close code tells you:**

| Code                                   | Meaning                                                                                                                                             | What to do                                                                                                                                |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `1006`                                 | The connection ended without a proper goodbye — typically a network device, firewall or proxy between Butler Sheet Icons and Qlik Sense dropping it | If it repeats, ask whoever manages that equipment whether long-lived WebSocket connections to Qlik Sense are being timed out for idleness |
| Anything else, usually with a `reason` | The Qlik Sense end closed the connection deliberately                                                                                               | Investigate the reason text; include it in a support request                                                                              |

A run that loses its connection occasionally and succeeds on a re-run is a network hiccup, not a
misconfiguration.

::: tip This is already made less likely — BSI 5.0.0 or later
Butler Sheet Icons sends a small keep-alive signal on the Qlik Sense connection every 20 seconds while it
is otherwise idle.

The reason is the gap above: a socket carrying no traffic for 30-odd seconds looks abandoned, and network
equipment is free to drop it without telling either end. Keeping a little traffic on it makes that far
less likely. This needs no configuration, applies to both Qlik Sense Cloud and QSEoW, and is not something
you will see in the log. Connections to Qlik Sense Cloud benefit most, since they cross the public
internet rather than your own network.

It makes a drop **less likely**, not recoverable — nothing retries a session that has already gone.
:::

::: warning Do not shorten `--pagewait` to avoid this
Shortening the wait used to reduce the idle time per sheet, but the keep-alive above now covers those gaps
regardless of how long they are. Setting `--pagewait` below what your sheets need to finish rendering buys
nothing here and produces thumbnails of half-drawn charts.
:::

::: tip A message that is not this — on BSI 4.1.0 and earlier
Up to and including 4.1.0, a warning about the engine session being _"closed from the other end, code
1000"_ appeared on **successful** runs too. Butler Sheet Icons was reporting its own tidy-up as though the
far end had hung up. Ignore it on those versions.

From 5.0.0 a message of this kind means what it says, and the code it quotes is worth including in a bug
report.
:::

### Proxy Configuration

**Symptoms:**

- Cannot reach internet for browser downloads
- Connection refused errors
- SSL/TLS errors

**Solutions:**

```bash
# Configure proxy settings
export http_proxy=http://username:password@proxy.company.com:8080
export https_proxy=https://username:password@proxy.company.com:8080

# For authentication-required proxies
export http_proxy=http://user:pass@proxy.company.com:8080
```

### Tag or content library name fails or matches nothing

**Symptoms:**

- A QSEoW run fails immediately with a `400` or `403` from Qlik Sense
- Or it completes normally but excludes nothing, even though the tags are set in the QMC

**Cause:**

Before BSI 4.0.0, names supplied to `--qliksensetag`, `--exclude-sheet-tag` and `--contentlibrary` were sent to the Qlik Sense Repository Service unprotected, so punctuation in a name was read as instructions rather than as part of the name. Each character failed in its own way:

| Character in the name | What you saw                                                   |
| --------------------- | -------------------------------------------------------------- |
| `&`                   | `400::Missing parameter value(s)`                              |
| `'`                   | `400::Cannot parse the expression:` followed by the query      |
| `#`                   | `403::XSRF prevention check failed. Possible XSRF discovered.` |
| `?` or `/`            | `Request path contains unescaped characters`                   |
| `%`                   | `URI malformed`                                                |

Names containing `+`, `=` or `,` were unaffected, as were names made only of letters, digits, spaces, hyphens and underscores.

Separately — and silently — giving **two or more** `--exclude-sheet-tag` values joined them into one name, so nothing matched and every sheet was updated. See [Sheet Exclusion](/guide/concepts/sheet-exclusion#exclusion-options).

**Solutions:**

1. **Upgrade to BSI 4.0.0 or later.** Names are now protected before being sent, and several exclude tags match any of them.
2. **Review apps where you used two or more exclude tags.** Sheets you meant to exclude have been getting new icons on every run. Re-run once exclusions work, or restore those icons by hand.
3. **Undo any renaming workaround.** If you renamed `R&D` to `RandD`, you can rename it back — update the matching option or environment variable at the same time.

## Browser Build Issues

### Every app fails with `Target closed` or `Protocol error` {#every-app-fails-with-target-closed-or-protocol-error}

**Symptoms:**

- Every app in the run fails, not just one
- Errors mention `TargetCloseError`, `Protocol error`, `Target closed` or `Session closed`
- The same job works on one server and fails on another with identical configuration

```
error: CLOUD APP (stack): TargetCloseError: Protocol error (Browser.getVersion): Target closed
error: Failed to process 2 of 2 app(s)
```

**Cause:**

The Chrome build being used cannot be driven by Butler Sheet Icons. Thumbnails are captured through a browser automation library, and that library is only tested against the Chrome builds current when it was released. Chrome's stable channel moves faster than the library does, so a build far enough ahead cannot be driven: Chrome launches normally, and the first instruction sent to it fails.

Nothing is wrong with Chrome, and nothing is wrong with your Qlik Sense environment.

[`browser check`](/reference/browser#check) distinguishes this from a browser that
never started, and names the build to change:
`Result: FAILED - the browser starts but cannot be driven by Butler Sheet Icons`.

Before BSI 4.0.0 the default was `latest`, meaning the newest _published_ build, so this could strike anyone — two servers could behave differently purely because each had a different build cached. From 4.0.0 the default is `recommended` and that class of failure went away.

::: warning It can still happen if you deliberately track Chrome's stable channel
`recommended` cannot get ahead of what Butler Sheet Icons can drive. Anything that floats can:

| `--browser-version` (or `BSI_*_BROWSER_VERSION`)   | Can drift ahead?                                             |
| -------------------------------------------------- | ------------------------------------------------------------ |
| `recommended` — the default                        | No                                                           |
| `stable`, or its old alias `latest`                | **Yes**, once Chrome's stable channel moves far enough ahead |
| A release channel: `beta`, `dev`, `canary`         | **Yes**                                                      |
| An explicit recent build id, e.g. `151.0.7922.138` | **Yes**                                                      |

Because `stable` means "whatever Chrome publishes as stable today", this appears overnight on a machine whose configuration has not been touched for months. That is the nature of the setting, not a fault in your environment.

If you never set `--browser-version` and never set a `BSI_*_BROWSER_VERSION` variable, this does not apply to you.
:::

**Solutions:**

1. **Use the recommended build**, which is the default from BSI 4.0.0 onward. Either remove `--browser-version` entirely or set it explicitly:

   ```bash
   --browser-version recommended
   ```

   From 4.0.0, Butler Sheet Icons also detects this itself and says so directly, naming the build instead of leaving you with a protocol error:

   ```
   error: QSEOW: Browser build 151.0.7922.109 started but stopped responding immediately. This build cannot be driven by Butler Sheet Icons.
   error: Use a different browser build: "--browser-version recommended" selects the build Butler Sheet Icons is tested with. The same value can be set via the command's BSI_*_BROWSER_VERSION environment variable.
   ```

2. **Check for a `BSI_*_BROWSER_VERSION` environment variable** overriding your command line. A scheduled job or unit file may still set `latest`.

3. **Install the recommended build ahead of time** so it is not downloaded during a scheduled run:

   ```bash
   butler-sheet-icons browser install
   ```

4. **Upgrade Butler Sheet Icons**, if you have a reason to keep tracking `stable`. Each release ships a browser automation library that drives the Chrome builds current at the time, so upgrading is what restores `stable` — pinning `recommended` is what avoids needing to.

::: tip Should you go back to `stable` afterwards?
Only if you have a specific reason to track Chrome's stable channel. `stable` will drift ahead of the tested build again — that is what it is for — and the failure above is what that looks like when it goes too far. `recommended` is the setting that keeps working without attention, and it needs no internet lookup, which also makes it the right choice on air-gapped and tightly firewalled machines.
:::

See [Choosing a browser build](/guide/concepts/browser-management#choosing-a-browser-build) for what each keyword selects, and [what `recommended` currently points at](/guide/concepts/browser-management#what-recommended-points-at).

## Sheet-Specific Issues

### Sheets you did not select were skipped or blurred

**Symptoms:**

- Sheets you never listed in `--exclude-sheet-number` kept their old icons
- Sheets you never listed in `--blur-sheet-number` came out blurred
- The run reported success — there was no error or warning

**Cause:**

Butler Sheet Icons before 4.0.0 read these two options incorrectly, in two ways at once:

- Only the last number you listed was used. `--exclude-sheet-number 3 7` behaved as though you had written `--exclude-sheet-number 7`.
- That number was then matched as a text fragment rather than as a whole sheet number, so `--exclude-sheet-number 12` also excluded sheets 1 and 2.

The more digits in the number, the more sheets were wrongly affected. A single one-digit number was always handled correctly. No other sheet filter was affected — `--exclude-sheet-status`, `--exclude-sheet-tag`, `--exclude-sheet-title`, `--blur-sheet-status` and `--blur-sheet-title` always worked as documented.

**How to confirm from an old log:**

At the default log level (`info`) Butler Sheet Icons logs one line per sheet it skipped or blurred, so a log from an earlier run tells you which sheets were affected:

```
Excluded sheet: 1: 'Sales overview', ...
Using blurred thumbnail for sheet 1: ...
```

These lines say **that** a sheet was skipped or blurred, not **why** — status, tag and title filters produce the same lines. To see the reason, re-run with `--loglevel verbose`, which adds a line naming the filter that matched:

```
Excluded sheet (via sheet number): 1: 'Sales overview', ...
Blurred sheet thumbnail (via sheet number): 1: 'Sales overview', ...
```

**Solutions:**

1. **Upgrade to BSI 4.0.0 or later.** Both options now keep every number you list and match each as a whole sheet number.

2. **Re-check your options before re-running.** If you worked around the old behaviour — listing sheet numbers one run at a time, or picking numbers that avoided the overlap — those workarounds are no longer needed and will now produce the wrong result.

3. **Re-run thumbnail generation.** Nothing corrects itself: sheets that were wrongly excluded still have their old icons, and sheets that were wrongly blurred still have blurred ones, until Butler Sheet Icons runs again.

See [Listing several sheet numbers](/guide/concepts/sheet-exclusion#listing-several-sheet-numbers) for how the options behave now.

### Sheets Not Loading

**Symptoms:**

- Blank screenshots
- "Sheet not found" errors
- Screenshots of loading screens

**Solutions:**

1. **Increase Wait Time**:

   ```bash
   # Complex sheets need longer load times
   --pagewait 10    # or higher for very complex sheets
   ```

2. **Check Sheet Status**:
   ```bash
   # Verify sheet isn't hidden or deleted
   # Check sheet permissions
   ```

### The thumbnail shows only the top of the sheet {#thumbnail-shows-only-the-top-of-the-sheet}

**Symptoms:**

- Charts near the bottom of a sheet are missing from its thumbnail
- The thumbnail looks cut off partway down the sheet, while the other sheets in the app look complete
- The run reported success — there was no error or warning

**Cause:**

The sheet is extended, so it is taller than one screen. Butler Sheet Icons captures each sheet in a browser window 1230 pixels wide, scrolled to the top, with its height chosen so the thumbnail is 3:2 (see [Thumbnail shape](/guide/concepts/sheet-parts#thumbnail-shape)). Only the part that fits on the first screen is captured, so a sheet extended once loses its bottom third. Nothing is zoomed or scaled, and no option changes the window size.

**How to confirm:**

Open the sheet in Qlik Sense. If it scrolls vertically, it is extended. In edit mode, **Sheet properties** shows **Extend sheet** switched on.

**Solutions:**

1. **Make the sheet fit on one screen**, if it does not need the extra height. The next run then captures all of it.

2. **Put the content that identifies the sheet near the top**, if the sheet has to stay extended. A thumbnail only needs to help users recognise the sheet.

**What does not help:** a larger sheet part. On Qlik Sense Enterprise on Windows, every `--includesheetpart` value ends at the same point on the sheet. The higher values only add the sheet title, the selection bar and the menu bar above the same content.

See [What fits in a thumbnail](/guide/concepts/sheet-parts#what-fits-in-a-thumbnail) for how much of an extended sheet each thumbnail shows.

### Thumbnails look squashed or stretched in the hub {#thumbnails-look-stretched}

**Symptoms:**

- Text in sheet thumbnails looks narrow, as if squeezed from the sides
- Circles, such as pie charts and gauges, look like ellipses
- The image file in the image directory looks right when opened on its own

**Cause:**

Qlik Sense shows every sheet thumbnail in a box with a fixed 3:2 shape, and stretches an image of any other shape to fill it. Thumbnails made before BSI 5.5.1 were not 3:2: with the default sheet part they were 1230 × 681 pixels on Qlik Sense Enterprise on Windows and 1230 × 473 on a Qlik Sense Cloud trial tenant. From 5.5.1 every thumbnail is made 3:2, see [Thumbnail shape](/guide/concepts/sheet-parts#thumbnail-shape).

**How to confirm:**

Check the size of a file in the image directory. On macOS, `sips -g pixelWidth -g pixelHeight thumbnail-*.png` prints it; on Windows, the file's **Properties → Details** shows it. A 3:2 image is 1.5 times as wide as it is tall, such as 1230 × 820.

**Solutions:**

1. **Run Butler Sheet Icons 5.5.1 or later** against the app again. The new thumbnails replace the old ones.

2. **If the run logs this warning**, the part of the sheet being captured did not change height with the browser window, so it could not be made 3:2:

   ```
   The captured sheet part (--includesheetpart 1) is 1230x500, not 3:2, even after resizing the browser window, so its height does not follow the window. It is captured as it is, and the hub will stretch it to fit its 3:2 thumbnail box.
   ```

   The run continues and the thumbnail is still uploaded, only its shape is off. Try another `--includesheetpart` value: `4`, the whole page, gets taller and shorter with the window on both platforms.

**Still stretched after a new run?** The browser you view the hub in may be showing the old images. On Qlik Sense Enterprise on Windows, Butler Sheet Icons uploads each thumbnail under the same file name every time. Versions before 6.1.0 did so on Qlik Sense Cloud too. Reload the hub page without the cache (Ctrl+F5, or Cmd+Shift+R on macOS).

### Screenshot Quality Issues

**Symptoms:**

- Blurry or pixelated images
- Wrong dimensions
- Missing content

If the missing content is at the bottom of the sheet, see [The thumbnail shows only the top of the sheet](/guide/troubleshooting#thumbnail-shows-only-the-top-of-the-sheet) first.

**Solutions:**

1. **Adjust Screenshot Area**:

   ```bash
   --includesheetpart 1    # Just sheet content
   --includesheetpart 2    # Include sheet title
   --includesheetpart 3    # Include sheet title and selection bar (not on Qlik Sense Cloud)
   --includesheetpart 4    # Full page
   ```

2. **Browser Settings**:

   ```bash
   # Thumbnails are rendered with Chrome only
   --browser chrome

   # Ensure browser is up to date
   butler-sheet-icons browser install --browser chrome
   ```

## Docker Issues

### Permission denied writing thumbnails from the Docker image {#permission-denied-writing-thumbnails-from-the-docker-image}

**Symptoms:**

- Running the Docker image on a **Linux** host, every app in the run fails
- The log contains `EACCES`
- The same command works on a macOS or Windows laptop

```
error: EACCES: permission denied, mkdir './img/cloud/6ab8a5b7-1f0e-4e9c-8b53-9f42b6c1a0d2'
error: CLOUD PROCESS APP: Failed to process app 6ab8a5b7-1f0e-4e9c-8b53-9f42b6c1a0d2: Error creating cloud image directory
```

On QSEoW the wording differs slightly — `QSEOW CREATE THUMBNAILS 1` in place of `CLOUD PROCESS APP`, and `qseow` in place of `cloud` in the path — but `EACCES` appears either way. Search your logs for `EACCES`.

A QSEoW **certificate** failure has the same underlying cause. If you mounted a folder holding `client.pem` and `client_key.pem` and saw this even though the files were plainly there, this is why — certificate files are normally readable only by their owner:

```
error: QSEOW CREATE THUMBNAILS 2: Missing certificate file(s)
```

**Cause:**

Before BSI 4.0.0, the container ran as a built-in unprivileged account that did not own the folder you mounted. Docker Desktop on macOS and Windows ignores ownership on mounted folders, so this only ever showed up on Linux — which is where scheduled runs live.

**Solutions:**

1. **Upgrade to BSI 4.0.0 or later and re-run.** No change to your command is needed. The container adopts the mounted folder's owner and logs one line when it does:

   ```
   butler-sheet-icons: running as uid 1000:1000, adopted from /nodeapp/img, so files written there belong to you
   ```

2. **Do not mount a `root`-owned folder.** The container deliberately will not run as root. Mount one you own instead.

3. **If you pass `--user` explicitly**, that is respected as given — make sure the account you name can write to the folder.

4. **Check for a `:ro` mount.** A read-only mount cannot receive thumbnails.

See [Docker Usage](/guide/advanced/docker#writing-thumbnails-to-a-mounted-folder-on-linux) for the full explanation.

## Reading the Logs

### Log messages changed in BSI 4.0.0

Several log lines named the wrong operation, or were punctuated inconsistently between platforms. Nothing about how Butler Sheet Icons behaves changed — only what it writes. **This matters if you have log monitoring that matches on the old text.**

```diff
- Closed session after updating sheet thumbnail images in QS Cloud app …
+ Closed session after removing sheet icons in QS Cloud app …

- CLOUD PROCESS APP 2: Failed to process app …
+ CLOUD REMOVE SHEET ICONS: Failed to process app …
```

Neither "updating" nor "generating" describes removing an icon, and the `2` was a leftover that did not name the command actually running.

A failure to start the built-in browser used to be punctuated differently per platform — QS Cloud used a colon after the prefix, QSEoW did not. Both now use the colon:

```diff
- CLOUD APP Could not launch virtual browser: …
- QSEOW Could not launch virtual browser: …
+ CLOUD APP: Could not launch virtual browser: …
+ QSEOW: Could not launch virtual browser: …
```

**One line is new at the default log level.** Running `qscloud remove-sheet-icons`, this was written at `verbose` and so was hidden at the default `info`:

```diff
+ Created session to <server or tenant>, engine version is <version>
```

It is now written at `info`, matching every other command that works on an app you named. Expect one extra line per app; use `--loglevel warn` to suppress it along with the other progress messages. Commands that re-open an app already announced by the step above them still log at `verbose`, so no app is announced twice in one run.

## Platform-Specific Issues

### Windows warns about the publisher, or will not run the download {#windows-publisher-warning}

**Symptoms:**

- **Windows protected your PC** — "Microsoft Defender SmartScreen prevented an unrecognised app from starting"
- The **Digital Signatures** tab is missing from the file's Properties
- An AppLocker or Windows Defender Application Control publisher rule does not match the executable
- The publisher shown is a person's name rather than Ptarmigan Labs AB

**Cause and fix, by symptom:**

| What you see | Why | What to do |
| --- | --- | --- |
| No digital signature at all | You are on **4.0.0 or 4.1.0**. The previous certificate expired shortly before 4.0.0, so those two releases shipped unsigned | Upgrade to a current release. No configuration change is needed |
| SmartScreen still warns, even on a signed release | SmartScreen goes on the _reputation_ a publisher and a file have built up, not merely on whether a signature exists, and a new release has none yet | Choose **More info**, check that the publisher reads Ptarmigan Labs AB, then **Run anyway** |
| A publisher rule stopped matching after an upgrade | The rule was written for the certificate of 5.0.0 to 5.2.0, or pinned to one release's certificate or thumbprint. From 5.2.1 the publisher is Ptarmigan Labs AB, and its certificate is replaced every day | Match on the publisher, Ptarmigan Labs AB — see [Building an application control rule](/reference/security#building-an-application-control-rule) |
| A publisher rule never matches | An unsigned executable cannot be permitted by a publisher rule under any configuration | Upgrade to a signed release |
| The publisher is a person's name | You are on **5.0.0 to 5.2.0**, signed with a Certum certificate issued to an individual open source developer | Expected for those releases. From 5.2.1 the publisher is Ptarmigan Labs AB |

**Always confirm the publisher, not just the status.** `Status` reading `Valid` only means the file carries an intact signature from a certificate Windows trusts — any correctly signed program passes that test. The subject naming Ptarmigan Labs AB is what says it came from us. Do not compare thumbprints: every release is signed with a new certificate.

```powershell
$sig = Get-AuthenticodeSignature -LiteralPath .\butler-sheet-icons.exe
$sig | Format-List Status, StatusMessage
$sig.SignerCertificate | Format-List Subject, Issuer, NotAfter
```

The expected certificate details, what the signature protects against, and how to build an AppLocker or WDAC rule are on [Windows code signing](/reference/security#windows-code-signing).

If your antivirus quarantines the file even though it is signed, and you obtained it from the [official release page](https://github.com/ptarmiganlabs/butler-sheet-icons/releases), add an exclusion — a single-file executable built from the Node.js runtime is a common source of false positives.

### Windows Issues

**Common Problems:**

- Windows Defender blocking binary
- PowerShell execution policy
- Path length limitations

**Solutions:**

```powershell
# Allow binary in Windows Defender
# Add exclusion for butler-sheet-icons.exe

# Set PowerShell execution policy
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser

# Use shorter paths
cd C:\BSI
```

### macOS Issues

**Common Problems:**

- Gatekeeper blocking unsigned binary
- Permission issues
- Notarization warnings

**Solutions:**

```bash
# Allow unsigned binary (if needed)
sudo spctl --master-disable

# Fix permissions
chmod +x butler-sheet-icons

# Clear quarantine flag
xattr -d com.apple.quarantine butler-sheet-icons
```

### Linux Issues

**Common Problems:**

- Missing dependencies
- Permission issues
- Display server issues in headless environments

**Solutions:**

```bash
# Install missing libraries
sudo apt-get update
sudo apt-get install -y libnss3 libatk-bridge2.0-0 libgtk-3-0

# Fix permissions
chmod +x butler-sheet-icons

# For headless servers
export DISPLAY=:99
```

## Performance Issues

### Slow Performance

**Symptoms:**

- Very long execution times
- Timeout errors
- High memory usage

**Solutions:**

1. **Optimize Settings**:

   ```bash
   # Reduce page wait time for simple sheets
   --pagewait 3

   # Use headless mode
   --headless true

   # Process fewer apps per run
   ```

2. **System Resources**:

   ```bash
   # Check system resources
   top
   free -h

   # Close other applications
   # Add more RAM if consistently hitting limits
   ```

## Getting Additional Help

### Enable Debug Logging

For detailed troubleshooting information:

```bash
butler-sheet-icons qscloud create-sheet-icons \
  --loglevel silly \
  --headless false \
  > debug.log 2>&1
```

### Capture Node Stack Traces

If you get errors or warnings while using the pre-built Butler Sheet Icons binaries, try re-running the command with Node trace flags to capture stack traces from the embedded runtime.  
Butler Sheet Icons automatically restarts itself with those flags when you append them directly (for example `--trace-warnings`), but setting `NODE_OPTIONS` makes it easy to reuse the same flags while you troubleshoot.

With these flags set the warning and error messages are likely more verbose and may reveal the root cause of the problem.

```bash
# macOS/Linux one-off command
NODE_OPTIONS="--trace-warnings --trace-deprecation --trace-uncaught" \
   butler-sheet-icons qscloud create-sheet-icons --loglevel debug ...
```

```powershell
# Windows PowerShell
$env:NODE_OPTIONS = "--trace-warnings --trace-deprecation --trace-uncaught"
butler-sheet-icons qscloud create-sheet-icons --loglevel debug ...
Remove-Item Env:NODE_OPTIONS
```

```cmd
REM Windows Command Prompt
set "NODE_OPTIONS=--trace-warnings --trace-deprecation --trace-uncaught"
butler-sheet-icons qscloud create-sheet-icons --loglevel debug ...
set NODE_OPTIONS=
```

These traces pair well with `--loglevel debug` or `--loglevel silly`, and clearing `NODE_OPTIONS` afterward prevents the flags from affecting unrelated Node processes.

### Gather System Information

When reporting issues, include:

1. **BSI Version**: `butler-sheet-icons --version`
2. **Operating System**: OS version and architecture
3. **Node.js Version** (if running from source): `node --version`
4. **Qlik Sense Version**: QSEoW version or QS Cloud
5. **Command Used**: Full command with options (redact credentials)
6. **Error Messages**: Complete error output
7. **Debug Logs**: With `--loglevel debug` enabled

### Community Support

- **GitHub Issues**: [Report bugs and issues](https://github.com/ptarmiganlabs/butler-sheet-icons/issues)
- **GitHub Discussions**: [Ask questions and share solutions](https://github.com/ptarmiganlabs/butler-sheet-icons/discussions)
- **Professional Support**: Contact [Ptarmigan Labs](https://ptarmiganlabs.com) for commercial support

### Contribution

If you find and fix an issue:

1. Fork the repository
2. Create a fix
3. Submit a pull request
4. Help improve the documentation

Most issues have been encountered before - check GitHub issues and discussions for similar problems and solutions.
