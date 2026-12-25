# JSON Run Report

::: warning Requires BSI 6.0.0 or later
Earlier versions do not have `--outputformat` on the thumbnail and removal commands, and stop with `error: unknown option '--outputformat'`.
:::

The log is written for people. A program that runs Butler Sheet Icons, such as a scheduler, a pipeline or a monitoring script, needs something it can read. Add `--outputformat json` to a run, and the run writes that instead: progress while it goes, and at the end a report of which apps were selected, what happened to each app and sheet, and how the run ended.

The four commands that work through apps have the option: `create-sheet-thumbnails` and `remove-sheet-icons`, on both [QSEoW](/reference/qseow) and [QS Cloud](/reference/qscloud).

::: code-group

```powershell [PowerShell]
# Read names with accents and other non-English letters correctly
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$report = .\butler-sheet-icons.exe qseow create-sheet-thumbnails `
  --host sense.example.com `
  --qliksensetag "Nightly thumbnails" `
  --outputformat json |
    ConvertFrom-Json | Where-Object type -eq 'run.done'

$report.outcome
$report.apps | Where-Object outcome -ne 'success' | Select-Object id, name, outcome
```

```bash [Bash]
./butler-sheet-icons qseow create-sheet-thumbnails \
  --host sense.example.com \
  --qliksensetag "Nightly thumbnails" \
  --outputformat json > run-output.jsonl

# The report is the last line
jq -c 'select(.type == "run.done") | {outcome, exitCode}' run-output.jsonl
```

:::

Like every other option, it can also be set with an environment variable: `BSI_QSEOW_CST_OUTPUTFORMAT`, `BSI_QSEOW_RSI_OUTPUTFORMAT`, `BSI_QSCLOUD_CST_OUTPUTFORMAT` or `BSI_QSCLOUD_RSI_OUTPUTFORMAT`. The default, `text`, changes nothing.

## Where the output goes {#where-the-output-goes}

With `--outputformat json`:

- **Standard output carries JSON and nothing else:** one line for each step of the run while it goes, and the report when it ends.
- **The whole log goes to standard error**, as plain text. Add `2> run.log` to keep it in a file.

The report is written however the run ends: when every app succeeded, when some or all of them failed, when the run stopped before its first app, when it was stopped with Ctrl-C or `docker stop`, and when it crashed. The [exit code](/reference/commands#exit-codes) is the same as without the option.

There are two exceptions:

- **A command line that is refused**: an option that is missing or misspelled, or a value that is not accepted. The run never starts, so there is no report. The reason is on standard error, standard output is empty, and the exit code is `1`. A program can read an empty standard output together with exit code `1` as "the command line is wrong".
- **A program that closes standard output itself** before the run ends. The run carries on, but the report has nowhere to go. See [When the reader goes away](#when-the-reader-goes-away).

### In Docker, leave out `-t` {#docker-without-t}

With `docker run -t`, Docker gives the container a terminal and mixes standard error into standard output. The report is still the last line, but the whole log comes before it, on the same stream. Leave out `-t`:

```bash
docker run --rm \
  -v "$PWD/cert:/nodeapp/cert:ro" \
  ptarmiganlabs/butler-sheet-icons:latest \
  qseow create-sheet-thumbnails \
  --host sense.example.com \
  --apiuserdir INTERNAL \
  --apiuserid sa_api \
  --login-method session \
  --logonuserdir ACME \
  --logonuserid svc_thumbnails \
  --qliksensetag "Nightly thumbnails" \
  --outputformat json > run-output.jsonl
```

`docker logs` keeps the two streams apart too, as long as the container was started without `-t`.

### Not together with interactive mode

`--outputformat json` cannot be combined with `-i`. [Interactive mode](/guide/interactive-mode) asks its questions on standard output, where the report goes, so Butler Sheet Icons refuses the combination with exit code `1`. Run interactive mode without it, then add `--outputformat json` to the command line it shows you at the end.

## One JSON object per line {#one-json-object-per-line}

Standard output is a series of lines, and each line is one complete JSON object. This format is known as JSON Lines. It differs from [`doctor check --outputformat json`](/reference/doctor#doctor-json), which prints a single document spread over many lines.

Every line has a `type`. **The report is the line whose `type` is `run.done`, and it is always the last one.** The lines before it are [progress](#progress-while-the-run-goes), and a program that only wants the report can ignore them.

## What the report contains {#what-the-report-contains}

An example, for a run over two apps where one failed. It is shortened, and spread over several lines only to make it readable:

```json
{
  "type": "run.done",
  "schemaVersion": 1,
  "time": "2026-12-15T02:04:12.000Z",
  "tool": "butler-sheet-icons",
  "toolVersion": "x.y.z",
  "command": "qseow create-sheet-thumbnails",
  "dryRun": false,
  "startedAt": "2026-12-15T02:00:00.000Z",
  "finishedAt": "2026-12-15T02:04:12.000Z",
  "outcome": "partial",
  "exitCode": 2,
  "appsAttempted": 2,
  "interrupted": null,
  "stopped": null,
  "error": null,
  "selection": {
    "named": 0,
    "fromSelector": 2,
    "total": 2,
    "selector": { "option": "qliksensetag", "value": "Nightly thumbnails" }
  },
  "counts": {
    "apps": {
      "selected": 2,
      "attempted": 2,
      "succeeded": 1,
      "partial": 0,
      "failed": 1,
      "interrupted": 0,
      "notStarted": 0
    },
    "sheets": {
      "seen": 6,
      "captured": 5,
      "blurred": 1,
      "excluded": 1,
      "cleared": 0,
      "noIcon": 0
    }
  },
  "unmatchedSheetSelectors": [],
  "appOwners": null,
  "apps": [
    {
      "id": "4d1b26e6-8e0e-47c5-8b9e-4d2a8a2c0e3f",
      "name": "Sales",
      "outcome": "success",
      "sheetCount": 6,
      "sectionAccess": false,
      "sheetsUpdated": 5,
      "durationMs": 61234,
      "sheets": [
        {
          "n": 1,
          "id": "b8f6e2a4-6d3c-4f8e-9a1b-2c3d4e5f6a7b",
          "title": "Overview",
          "action": "update",
          "reason": null
        },
        {
          "n": 2,
          "id": "JmNqPq",
          "title": "Margins",
          "action": "blur",
          "reason": "--blur-sheet-tag"
        },
        {
          "n": 3,
          "id": "e1c4a7d0-1b2c-4d3e-8f90-a1b2c3d4e5f6",
          "title": "Drafts",
          "action": "skip",
          "reason": "--exclude-sheet-tag"
        }
      ]
    },
    {
      "id": "a3e0f5d2-000a-464f-998d-33d333b175d7",
      "name": "Finance",
      "outcome": "failed",
      "sheetCount": 4,
      "sectionAccess": false,
      "sheetsUpdated": null,
      "durationMs": null,
      "sheets": []
    }
  ]
}
```

| Field | What it says |
| --- | --- |
| `type` | Always `run.done` for the report |
| `schemaVersion` | The version of this layout. See [Keeping a program working across versions](#keeping-a-program-working-across-versions) |
| `time` | When the line was written, in UTC. Every line has one |
| `tool`, `toolVersion` | `butler-sheet-icons`, and the version that wrote the report |
| `command` | The command that ran, for example `qscloud remove-sheet-icons` |
| `dryRun` | `true` for a [dry run](/guide/concepts/dry-run), which changes nothing |
| `startedAt`, `finishedAt` | When the run started and ended, in UTC |
| `outcome` | How the run ended, in one word. See [the table below](#run-outcome) |
| `exitCode` | The exit code the process ends with |
| `appsAttempted` | How many apps the run started on. `0` means the run stopped before its first app |
| `interrupted` | `null`, or [what stopped the run](#what-stopped-the-run) |
| `stopped` | `null`, or the app at which the run stopped itself, and why: `{ "appId": "...", "reason": "..." }`. See [What exits with 1](/reference/commands#what-exits-with-1) |
| `error` | `null`, or `{ "message": "..." }`: the first error that stopped the run. An error that only failed one app is in the log, not here |
| `selection` | How the apps were chosen: how many were named with `--appid` (`named`), how many came from `--qliksensetag` or `--collectionid` (`fromSelector`), how many apps that made in all (`total`), and which tag or collection it was (`selector`). `null` when the run stopped before it had chosen its apps |
| `counts.apps` | Apps by outcome. `notStarted` counts the apps a stopped run never reached |
| `counts.sheets` | Sheets by what happened to them: `seen`, `captured`, `blurred`, `excluded`, and for `remove-sheet-icons`, `cleared` and `noIcon` (had no icon to remove) |
| `unmatchedSheetSelectors` | The [sheet numbers and titles that matched no sheet](/guide/concepts/sheet-blurring#no-matching-sheet) in any app, as a list of `{ "option": "blur-sheet-title", "value": "Salse" }`. An empty list when every value matched a sheet, or none was given. `null` when that is not known, because no app could be checked, and always for `remove-sheet-icons`, which has none of the options. BSI 6.1.0 or later |
| `appOwners` | `null`, or what happened to the owner of each app. See [Apps that were given a temporary owner](#app-owners). BSI 6.1.0 or later |
| `apps` | One entry per app the run started on, in the order they were processed |
| `apps[].outcome` | `success`, `partial`, `failed` or `interrupted` |
| `apps[].name` | The app's name, or `null` if the app failed before it could be read |
| `apps[].sheetCount` | Sheets in the app, or `null` if the app failed before they were read |
| `apps[].sectionAccess` | `true` if the app uses [section access](/guide/concepts/section-access), `false` if not, and `null` when that is not known. Always `null` for `remove-sheet-icons`, which does not ask. BSI 6.1.0 or later |
| `apps[].sheetsUpdated` | Sheets that were given a new thumbnail, or `null` when not known |
| `apps[].durationMs` | How long the app took, in milliseconds, or `null` |
| `apps[].sheets` | What happened to each sheet: its position `n`, its `id` (as in the sheet's address in the browser), its `title`, the `action` (`update`, `blur`, `skip` or `clear`), and for a skipped or blurred sheet the `reason`, which names the option or rule responsible |

### How the run ended {#run-outcome}

| `outcome` | Meaning | Exit code |
| --- | --- | --- |
| `success` | Every app was processed | `0` |
| `partial` | Some of the work was done and some was not | `2` |
| `failed` | No app was processed, or the run stopped itself or crashed | `1` |
| `not-started` | The run stopped before its first app. `error` says why | `1` |
| `interrupted` | The run was stopped from outside | `130`, `143`, `129` or `141` |

An app's `outcome` is `partial` when at least one of its sheets was done and at least one could not be. [What exits with 2](/reference/commands#what-exits-with-2) says exactly what counts. To find the apps worth running again, take every app whose `outcome` is not `success`.

### What stopped the run {#what-stopped-the-run}

When a run was stopped from outside, `interrupted` says how:

| `interrupted` | What happened |
| --- | --- |
| `{ "signal": "SIGINT", "source": "signal" }` | Ctrl-C. `SIGTERM` is `docker stop` or `kubectl delete pod`, and `SIGHUP` a closed terminal |
| `{ "signal": null, "source": "stdin" }` | A `stop` on standard input, with [`--stop-on-stdin`](/guide/concepts/interrupting-a-run#stop-on-stdin) |
| `{ "signal": null, "source": "output" }` | The program reading the log closed it. See [When the reader goes away](#when-the-reader-goes-away) |

See [Stopping a run part-way through](/guide/concepts/interrupting-a-run) for what a stopped run leaves behind.

### Apps that were given a temporary owner {#app-owners}

::: warning Requires BSI 6.1.0 or later
In earlier versions, only the log and the summary at the end of it say that an app has been left with the wrong owner.
:::

With [`--change-app-owner`](/guide/concepts/app-owner-change) on `qseow create-sheet-thumbnails`, Butler Sheet Icons makes the login user the owner of each app while it works on the app, and then gives the app back to its owner. If a run is cut off in the middle of an app, that last step may not happen, and somebody has to do it by hand. `appOwners` says which app that is, and who to give it back to.

It has one entry for each app whose owner Butler Sheet Icons looked up. This one is from a run that was cut off while it worked on the app `Sales`:

```json
"appOwners": [
  {
    "appId": "4d1b26e6-8e0e-47c5-8b9e-4d2a8a2c0e3f",
    "appName": "Sales",
    "state": "changed",
    "from": "ACME\\anna",
    "to": "ACME\\joe",
    "notGivenBack": [
      {
        "id": "5f2a7c31-0d4e-4b6a-9c8f-1e2d3c4b5a69",
        "name": "Joe's notes",
        "objectType": "sheet"
      }
    ]
  }
]
```

JSON writes a backslash as two, so `"ACME\\anna"` is the user `ACME\anna`.

| Field | What it says |
| --- | --- |
| `appId`, `appName` | The app |
| `state` | What happened to the app's owner. See the next table |
| `from` | Who owned the app before the run |
| `to` | The login user, who owns the app while it is processed. `null` in a dry run with `--skip-login`, which cannot know who that is |
| `notGivenBack` | Objects in the app that belonged to the login user before the run, and that still have to be given back to the login user. An empty list when there are none. `name` is `null` for an object that has no name |

| `state` | What it means |
| --- | --- |
| `restored` | The app was given back to its owner |
| `unchanged` | The login user already owned the app, so nothing was changed |
| `change-failed` | The owner could not be changed. The app still has its owner, and was not processed |
| `changed-elsewhere` | Somebody else changed the owner while the app was processed, and Butler Sheet Icons left it that way. `from` is who owned it before |
| `planned` | A dry run. A real run would change the owner, and then give the app back |
| `changing`, `changed`, `restore-failed` | **The login user may still own the app.** Give it back, see below |
| `giving-back`, `give-back-failed` | The app is back with its owner, but **the objects in `notGivenBack` may not be back** with the login user. Give them back, see below |

A run that comes to its end never leaves `changing`, `changed` or `giving-back` behind. You only see them when the run was cut off: by a second Ctrl-C or `stop`, by a shutdown that could not finish, or by a crash.

`appOwners` is `null` when the run did not use `--change-app-owner`, or stopped before it was ready to start on the first app. An app without an entry still has its owner: the run stopped, or the app failed, before anything was changed in it. So the list can also be empty.

#### Finding an app that has to be given back {#finding-an-app-to-give-back}

These commands show the entries that need somebody's attention. They show nothing when all is well:

::: code-group

```powershell [PowerShell]
$report = Get-Content run-output.jsonl | ConvertFrom-Json | Where-Object type -eq 'run.done'

$report.appOwners | Where-Object state -in 'changing', 'changed', 'restore-failed', 'giving-back', 'give-back-failed'
```

```bash [Bash]
jq 'select(.type == "run.done") | .appOwners[]?
  | select(.state | IN("changing", "changed", "restore-failed", "giving-back", "give-back-failed"))' run-output.jsonl
```

:::

For each entry, in this order:

1. **Give the app back to `from`.** In the QMC, under **Apps**, edit the app and set **Owner**. When the state is `giving-back` or `give-back-failed`, this has already been done.
2. **Then give each object in `notGivenBack` to `to`.** In the QMC, under **App objects**, edit the object and set **Owner**.

The order matters. When an app gets a new owner, Qlik Sense moves the previous owner's objects in the app along with it. So giving the app back also moves the login user's own objects, and they have to be given back after that.

If Butler Sheet Icons is killed outright, for example with `kill -9`, there is no report. The log is then the only record of who owned the app; see [If Butler Sheet Icons is killed](/guide/concepts/app-owner-change#if-killed).

## Progress while the run goes {#progress-while-the-run-goes}

Before the report, a run writes a line each time it moves on, so a program can show progress, or react to one app without waiting for the whole run. The lines come in this order:

| `type` | Written when | Fields |
| --- | --- | --- |
| `run.start` | Once, when the apps are chosen and before the first one | `tool`, `toolVersion`, `command`, `dryRun`, `selection` (as in the report), and `appIds`, the apps in the order they will be processed |
| `app.start` | Work on an app begins | `appId`, its position `n`, and `total`, the number of apps in the run |
| `app.open` | The app is open and its sheets are listed. This can take a while after `app.start` | `appId`, `name`, `sheetCount`, `sectionAccess` |
| `sheet.done` | A sheet is done (see below) | `appId`, `sheetId`, and the sheet as the report shows it: `n`, `title`, `action`, `reason` |
| `app.done` | Work on the app has ended, whatever the outcome | `appId`, and the app as the report shows it: `name`, `outcome`, `sheetCount`, `sectionAccess`, `sheetsUpdated`, `durationMs` |
| `run.done` | The run has ended. This is the report | See [What the report contains](#what-the-report-contains) |

Every line also has `schemaVersion` and `time`. The progress lines carry the same values as the report, so the two never disagree.

A run over one app with two sheets, where the second sheet is excluded, writes these lines, followed by its `run.done` report:

```json
{"type":"run.start","schemaVersion":1,"time":"2026-12-15T02:00:00.000Z","tool":"butler-sheet-icons","toolVersion":"x.y.z","command":"qseow create-sheet-thumbnails","dryRun":false,"selection":{"named":1,"fromSelector":0,"total":1,"selector":null},"appIds":["4d1b26e6-8e0e-47c5-8b9e-4d2a8a2c0e3f"]}
{"type":"app.start","schemaVersion":1,"time":"2026-12-15T02:00:00.010Z","appId":"4d1b26e6-8e0e-47c5-8b9e-4d2a8a2c0e3f","n":1,"total":1}
{"type":"app.open","schemaVersion":1,"time":"2026-12-15T02:00:21.400Z","appId":"4d1b26e6-8e0e-47c5-8b9e-4d2a8a2c0e3f","name":"Sales","sheetCount":2,"sectionAccess":false}
{"type":"sheet.done","schemaVersion":1,"time":"2026-12-15T02:00:24.950Z","appId":"4d1b26e6-8e0e-47c5-8b9e-4d2a8a2c0e3f","sheetId":"b8f6e2a4-6d3c-4f8e-9a1b-2c3d4e5f6a7b","n":1,"title":"Overview","action":"update","reason":null}
{"type":"sheet.done","schemaVersion":1,"time":"2026-12-15T02:00:25.010Z","appId":"4d1b26e6-8e0e-47c5-8b9e-4d2a8a2c0e3f","sheetId":"e1c4a7d0-1b2c-4d3e-8f90-a1b2c3d4e5f6","n":2,"title":"Drafts","action":"skip","reason":"--exclude-sheet-tag"}
{"type":"app.done","schemaVersion":1,"time":"2026-12-15T02:00:31.200Z","appId":"4d1b26e6-8e0e-47c5-8b9e-4d2a8a2c0e3f","name":"Sales","outcome":"success","sheetCount":2,"sectionAccess":false,"sheetsUpdated":1,"durationMs":31190}
```

What a `sheet.done` line means depends on the run:

- **`create-sheet-thumbnails`:** the sheet's thumbnail image was made (`update` or `blur`), or the sheet was left out (`skip`). The images are uploaded to Qlik Sense after the app's last sheet, so it is the app's `app.done` line that says whether that worked.
- **`remove-sheet-icons`:** the sheet's icon was removed (`clear`), or it had none (`clear`, with the reason `no icon currently set`).
- **A dry run:** what a real run would do to the sheet. A dry run writes the same kinds of line in the same order as a real run, with `"dryRun": true` on `run.start`, and changes nothing.

A sheet that could not be done gets no `sheet.done` line. Its app's `app.done` line then has the outcome `partial` or `failed`, and the log says why. An app that could not be opened gets `app.start` and `app.done`, with no `app.open` between them.

### When a run stops early

A run that is stopped from outside ends the app it is on with an `app.done` line whose outcome is `interrupted`, and then writes the report. **That `app.done` line can be missing**, so a program should not wait for it once a run has been stopped. It is missing when:

- a second Ctrl-C or `stop` ends the run at once;
- the app is still winding down eight seconds after the stop, and the run exits without waiting longer. The log then says `Shutdown did not finish within 8s`;
- the run cannot finish winding down at all. The log then says `The run was stopped, but its shutdown could not finish`.

The report is written in every case. A run that stops before its apps are chosen, for example because it cannot reach the server, writes the report alone.

### Following a run from a script

Filter on `type`. For example, to print each app's outcome as it finishes:

::: code-group

```powershell [PowerShell]
.\butler-sheet-icons.exe qseow create-sheet-thumbnails ... --outputformat json |
    ForEach-Object { $_ | ConvertFrom-Json } |
    Where-Object type -eq 'app.done' |
    ForEach-Object { "$($_.appId) $($_.outcome)" }
```

```bash [Bash]
./butler-sheet-icons qseow create-sheet-thumbnails ... --outputformat json |
  jq -r --unbuffered 'select(.type == "app.done") | "\(.appId) \(.outcome)"'
```

:::

## When the reader goes away {#when-the-reader-goes-away}

**Standard output closes.** With `--outputformat json` it carries only these lines. If the program reading them stops before the run ends, for example `| head -n 1` or a monitoring script that disconnects, Butler Sheet Icons does not stop the run halfway through an app:

- the run carries on to the end and finishes as usual;
- it says once, on standard error, that standard output was closed;
- it writes nothing more to standard output, so there is no report;
- it exits with the exit code the run would have had anyway.

**Standard error closes.** It carries the log, and a log nobody reads usually means that the program that started the run has gone. Butler Sheet Icons then stops the run the way Ctrl-C does: it closes the browser, and puts back any app owner it changed with [`--change-app-owner`](/guide/concepts/app-owner-change). Then it writes the report and exits with `141`.

Two cases keep their own exit code. If the run was already being stopped, by Ctrl-C, `docker stop` or a `stop` on standard input, it exits the way that stop does. If the report had already been written, it exits with the code the report states.

Without `--outputformat json` the log goes to standard output, and closing that during a run stops it in the same clean way. See [During a run, the run stops cleanly first](/guide/advanced/crash-dumps#closed-log-stops-cleanly).

## What the report never contains {#what-the-report-never-contains}

The report says what happened, not how the run was set up. It never contains the API key, passwords, or the contents or paths of certificate files, and the server or tenant address is not one of its fields. The same holds for the progress lines.

Three things in it come from your setup, so check them before you share a report outside your organisation:

- **`selection.selector`** repeats the tag or collection the apps were chosen by, as you gave it to `--qliksensetag` or `--collectionid`.
- **`error.message`** is the error as Butler Sheet Icons logged it, and it can name the server, for example `getaddrinfo ENOTFOUND sense.example.com`. Credentials inside a message, such as a password in an address, are replaced by `[REDACTED]`.
- **`appOwners`** has the names of users in your organisation, for example `ACME\anna`, and the names of apps and objects.

## Keeping a program working across versions {#keeping-a-program-working-across-versions}

`schemaVersion` is `1`. It stays `1` while fields are only added. It goes up when a field is renamed or removed, or when the meaning of a field or a value changes, and the release notes say so.

To keep a program working across upgrades:

- **Ignore fields you do not know.** New ones may appear in any release.
- **Skip lines whose `type` you do not know.** New kinds of progress line may appear in any release. The report is always the line whose `type` is `run.done`.
- **Expect an `action` you do not know.** A sheet's `action` may gain new values, for example for a sheet that could not be done.
- **Treat an `outcome` you do not know as "not a success".**
- **Treat a `state` in `appOwners` that you do not know as something to look into.**
- **Check `schemaVersion`**, and stop with a clear message if it is higher than the version your program was written for.
- **Take the exit code from `exitCode`** in the report, or from the process. They are always the same.

## Related

- [Exit codes](/reference/commands#exit-codes): what each exit code means
- [CI/CD Integration](/guide/advanced/ci-cd): running Butler Sheet Icons from a pipeline or a scheduler
- [Stopping a run part-way through](/guide/concepts/interrupting-a-run): what a stopped run leaves behind
- [The Run Card](/guide/concepts/run-card): the same information, written for people
