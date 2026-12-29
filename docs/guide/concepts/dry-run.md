# Dry runs: see what a run would change before it changes anything

::: warning Requires BSI 5.0.0 or later
Earlier versions do not have the `--dry-run` option.
:::

Four Butler Sheet Icons commands change Qlik Sense apps in place, with no undo:

- `qseow create-sheet-thumbnails` (see [/reference/qseow](/reference/qseow))
- `qscloud create-sheet-thumbnails` (see [/reference/qscloud](/reference/qscloud))
- `qseow remove-sheet-icons` (see [/reference/qseow](/reference/qseow#remove-sheet-icons))
- `qscloud remove-sheet-icons` (see [/reference/qscloud](/reference/qscloud))

All four accept `--dry-run`. With the flag set, Butler Sheet Icons **does every read the
real run would do — connects, signs in to the APIs, resolves the app list, lists every
sheet, and applies every exclude and blur rule the command has — and then stops.** Nothing is captured,
uploaded, overwritten or deleted. Instead it prints the plan: what would happen to every
sheet in every selected app, and which of your options is responsible for each decision.

A dry run announces itself immediately — the log opens with a
`DRY RUN of <command>: planning only - NOTHING WILL BE CHANGED` banner before anything
connects, the [run card](/guide/concepts/run-card)'s `PLAN` block reads `WOULD OVERWRITE …`
rather than `WILL OVERWRITE …`, and each app line reads `plan app 1/2 …` rather than
`app 1/2 …`.

## Why you would use it

The dangerous part of a thumbnail run is not the connection settings — a wrong host or a
bad API key fails loudly on the first request. The dangerous part is **sheet selection,
which fails silently** (see [Sheet exclusion](/guide/concepts/sheet-exclusion) and
[Sheet blurring](/guide/concepts/sheet-blurring)):

- A misspelled `--exclude-sheet-title` or `--blur-sheet-title` behaves exactly as if the option
  was never given. For the blur rule that means publishing readable thumbnails you believed
  were blurred. From BSI 6.1.0 the run
  [names a title or number that matches no sheet](/guide/concepts/sheet-blurring#no-matching-sheet),
  but by the end of a real run the thumbnails are already in place. (A misspelled sheet tag was
  just as silent before BSI 6.0.0. Now
  [a tag that does not exist stops the run](/guide/concepts/sheet-blurring#a-blur-tag-must-exist),
  dry or not.)
- `--appid` and the tag/collection selectors are additive: a tag that matches more apps than
  you expected updates more apps than you expected.
- `--exclude-sheet-number` counts sheet positions in Butler Sheet Icons' processing order,
  which is not something you can see in the QMC. An off-by-one is invisible until afterwards.

A dry run makes all three visible before anything is touched.

## Running it

Add `--dry-run` to the exact command line you intend to run — same options, same
environment variables:

::: code-group

```powershell [PowerShell]
.\butler-sheet-icons.exe qseow create-sheet-thumbnails `
    --host sense.company.com `
    --appid a1b2c3d4-0000-4a1b-9c8d-000000000001 `
    --qliksensetag "sheet-thumbnails" `
    --exclude-sheet-status private `
    --exclude-sheet-title "Internal notes" `
    --blur-sheet-tag "confidential" `
    --apiuserdir INTERNAL --apiuserid sa_api `
    --logonuserdir COMPANY --logonuserid svc_bsi --logonpwd password-here `
    --dry-run
```

```bash [Bash]
./butler-sheet-icons qseow create-sheet-thumbnails \
    --host sense.company.com \
    --appid a1b2c3d4-0000-4a1b-9c8d-000000000001 \
    --qliksensetag "sheet-thumbnails" \
    --exclude-sheet-status private \
    --exclude-sheet-title "Internal notes" \
    --blur-sheet-tag "confidential" \
    --apiuserdir INTERNAL --apiuserid sa_api \
    --logonuserdir COMPANY --logonuserid svc_bsi --logonpwd password-here \
    --dry-run
```

:::

`--dry-run` is deliberately **not** available as an environment variable. A `BSI_DRY_RUN`
inherited by a scheduler would silently turn every scheduled run into a no-op — the inverse
of the surprise the flag exists to prevent.

The report always prints, even at `--log-level warn` or `error`: the report is the entire
product of a dry run, so its visibility does not depend on the log level.

## Reading the report

Once the app selection is resolved — and before anything could be written — the dry run
prints a `PLAN` block with the resolved selection, every rule and its match count, and the
overwrite warning in the conditional:

```
PLAN
  server        sense.company.com   https, no virtual proxy
                engine 4747, qrs 4242, schema 12.612.0
  release       2026-May   detected from repository build 31.62.3.0
  api user      INTERNAL\sa_api via ./cert/client.pem
  logon user    COMPANY\svc_bsi
  apps          1   1 named by --appid, 1 matched by --qliksensetag "sheet-thumbnails", 1 selected twice
  sheet part    1 of 4 -- sheet objects only
  exclude       title "Internal notes", status private
  blur          tag "confidential" (1 sheets)
  browser       chrome (version: recommended), headless, 5s per sheet
  images        ./img/qseow/<app-id>   3:2, 1230x820 for a full-width sheet part
  uploads to    content library "Butler sheet thumbnails"
  WOULD OVERWRITE existing sheet thumbnails in 1 app(s), 1 of them published
```

The report then lists every app, every sheet, and the decision with the option responsible.
This is the exact output the command above produces (timestamps trimmed):

```
DRY RUN of qseow create-sheet-thumbnails - nothing will be changed

App 1/1: "Finance operations" (a1b2c3d4-0000-4a1b-9c8d-000000000001)
  7 sheets

   #  Sheet                 Would do
   1  Overview              update
   2  Sales detail          update, blurred  (--blur-sheet-tag)
   3  Scratch               skip  (--exclude-sheet-status private)
   4  Internal notes        skip  (--exclude-sheet-title)
   5  KPI summary           skip  (hidden by show condition)
   6  Regional              update
   7  Notes                 update

Summary: 1 app(s), 7 sheets. 4 would be updated (1 blurred), 3 skipped.
Nothing was changed. Re-run without --dry-run to apply.
```

Things to check before running for real:

- **The `Would do` column.** If you passed a blur option and no row says `blurred`, the rule
  matched nothing — check the spelling of the title, or whether any sheet in the app carries
  the tag. This situation is exactly what the dry run exists to catch. From BSI 6.1.0, a title
  or number that matches no sheet in any of the apps is also named below the summary, on a line
  that starts with `NO MATCH`.
- **The `apps` line in the `PLAN` block.** If the tag or collection matched more apps than
  you expected, the real run would update more apps than you expected. `selected twice`
  counts apps that were both named and matched — they are processed once.
- **`PLAN INCOMPLETE` or `could not be fully planned` lines.** If an app or sheet could not
  be read, the report says so explicitly rather than presenting a partial plan as complete —
  and it withholds the "re-run without `--dry-run`" invitation until the plan is complete.
  The exit code is then not 0 either: see [Exit code](#exit-code) below.

For the two `remove-sheet-icons` commands the column reads `clear icon` instead, and sheets
that currently have no icon are marked `(no icon currently set)`. The real run agrees with that
row rather than contradicting it: it skips those sheets instead of clearing something already
clear, so a removal repeated over an app it has already cleared writes nothing and does not save
the app.

The summary line counts them the same way, so the plan and the run it predicts state the same
numbers. On an app with nine sheets, eight of which carry an icon:

```
Summary: 1 app(s), 9 sheets. 8 icon(s) would be cleared, 1 with no icon, 0 skipped.
```

and the real run on that app reports the matching split:

```
  sheets        9 seen, 8 icon(s) cleared, 1 had no icon
```

The `with no icon` part appears only when there is at least one such sheet. It is worth reading
before a repeat removal: over an app that has already been cleared the plan reads
`0 icon(s) would be cleared, 9 with no icon`, which says plainly that the run would write
nothing — rather than appearing to promise a fresh sweep.

The two platforms differ in what else is removed, and the plan says so. On Qlik Sense Cloud
each app's section also shows how many thumbnail files would be deleted from the app's media
library, as `N thumbnail media file(s) would also be deleted from the app media library`. On
QSEoW nothing is deleted from the content library — only the link from each sheet to its
icon is cleared — so the plan's warning names sheet icons alone.

Neither removal command has exclude or blur rules, so there are none to apply.

## What a dry run does not prove

- **It does not verify the web UI login.** No browser is started, so the
  `--logonuserdir`/`--logonuserid`/`--logonpwd` credentials (and the Cloud login) are never
  exercised. On client-managed Qlik Sense the certificate and repository API path _is_
  exercised — those are different credentials.
- **It does not check that `--imagedir` is writable.** Creating the image directory is a
  write, so a dry run never attempts it. A real run in Docker can still fail on a
  read-only or root-owned image directory that the dry run reported nothing about.
- **It does not prove a sheet will render.** Page timeouts and rendering problems are
  runtime outcomes of a real run.
- **It is a snapshot.** Apps and sheets can change between the dry run and the real run,
  especially when a tag or collection selects them.

## Exit code

The exit code says how much could be planned:

| Exit code | Meaning                                                                                                                                                   |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0`       | Every app could be planned, even if every sheet in it was excluded. Check the report rather than the exit code for that                                    |
| `1`       | Nothing could be planned. A certificate is missing, [a tag does not exist](/guide/troubleshooting#tag-does-not-exist), no apps matched, or none of the apps exists or can be read. The real run would exit with `1` as well |
| `2`       | Some apps could be planned and some could not                                                                                                             |

::: warning Changed in BSI 6.0.0
Before 6.0.0, a plan that was complete for only some of the apps exited with `1`.
:::

A [JSON report](/guide/advanced/json-run-report) of the plan, for a program to read, is
available with `--outputformat json` (BSI 6.0.0 or later).
