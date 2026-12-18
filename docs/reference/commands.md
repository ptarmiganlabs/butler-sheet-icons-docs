# Commands Overview

Butler Sheet Icons provides commands for Qlik Sense Cloud, Qlik Sense Enterprise on Windows (QSEoW), and browser management utilities.

## Command Structure

```bash
butler-sheet-icons <platform> <command> [options]
```

- `<platform>`: `qscloud`, `qseow`, `browser`, or `doctor`
- `<command>`: Specific action to perform
- `[options]`: Command-specific parameters

## Quick Reference

| Platform  | Command                   | Purpose                              | Alias                     |
| --------- | ------------------------- | ------------------------------------ | ------------------------- |
| `qscloud` | `create-sheet-thumbnails` | Create thumbnails for QS Cloud apps  | `create-sheet-icons`      |
| `qscloud` | `remove-sheet-icons`      | Remove thumbnails from QS Cloud apps | `remove-sheet-thumbnails` |
| `qscloud` | `list-collections`        | List available collections           | —                         |
| `qseow`   | `create-sheet-thumbnails` | Create thumbnails for QSEoW apps     | `create-sheet-icons`      |
| `qseow`   | `remove-sheet-icons`      | Remove thumbnails from QSEoW apps    | `remove-sheet-thumbnails` |
| `browser` | `check`                   | Check this machine can take screenshots | —                      |
| `browser` | `install`                 | Install browser for BSI              | —                         |
| `browser` | `list-installed`          | Show installed browsers              | —                         |
| `browser` | `list-available`          | Show available browsers for download | —                         |
| `browser` | `uninstall`               | Remove specific browser              | —                         |
| `browser` | `uninstall-all`           | Remove all browsers                  | —                         |
| `doctor`  | `check`                   | Diagnose what would stop BSI working | —                         |

::: warning `qseow remove-sheet-icons` requires BSI 5.0.0 or later
Before 5.0.0, sheet icons could only be removed on Qlik Sense Cloud.
:::

## Global Options

These options are available for most commands:

| Option       | Description              | Default |
| ------------ | ------------------------ | ------- |
| `--loglevel` | Logging verbosity        | `info`  |
| `--help`     | Show command help        | -       |
| `--version`  | Show version information | -       |

### Log Levels

- `error` - Only errors
- `warn` - Warnings and errors
- `info` - General information (default)
- `verbose` - Detailed operation info
- `debug` - Debug information
- `silly` - Everything including websocket traffic

## Exit codes

::: warning Changed in BSI 6.0.0
Before 6.0.0, a run in which some apps failed and a run in which every app failed both exited with `1`. They now have different exit codes. If a script or scheduler checks for `1` specifically, see [Upgrading to 6.0.0](/guide/advanced/ci-cd#upgrading-to-6-0-0).

Before 4.0.0, the exit code was always `0`, whatever happened during the run.
:::

Every command reports its outcome in the process exit code:

| Exit code | Meaning |
| --------- | --- |
| `0`       | Everything the command was asked to do succeeded. For a run over apps: every app was processed. |
| `1`       | Nothing succeeded: the command line was refused, the run stopped before its first app, or every app failed. Also a run that [stopped itself](#what-exits-with-1) to protect the apps that were left. |
| `2`       | Partly done: some of the work was done and some could not be. See [What exits with 2](#what-exits-with-2). |
| `130`     | The run was stopped with Ctrl-C (SIGINT). See [Stopping a run](/guide/concepts/interrupting-a-run#exit-codes). |
| `143`     | The run was stopped with SIGTERM (`docker stop`, `kubectl delete pod`), or with a `stop` on standard input ([`--stop-on-stdin`](/guide/concepts/interrupting-a-run#stop-on-stdin)). See [Stopping a run](/guide/concepts/interrupting-a-run#exit-codes). |
| `129`     | The terminal was closed or the connection dropped (SIGHUP). See [Stopping a run](/guide/concepts/interrupting-a-run#exit-codes). |
| `141`     | The program reading the command's output closed it. See [Exit code 141](#exit-code-141). |

A run that was stopped always exits with one of the last four codes, however many apps it had finished by then.

Only the four commands that work through apps report `2`: `create-sheet-thumbnails` and `remove-sheet-icons`, on both QSEoW and QS Cloud, whether you start them directly or from [interactive mode](/guide/interactive-mode). Every other command (`browser`, `doctor`, `qscloud list-collections`) exits with `0` or `1`.

### What exits with 1 {#what-exits-with-1}

- **A command line Butler Sheet Icons refuses:** an option that is missing or misspelled, or a value it does not accept. The reason is printed, and nothing else happens.
- **A run that stops before its first app.** For example:
  - the Qlik Sense server or the Qlik Sense Cloud tenant cannot be reached, or the tenant's answer names no user;
  - the certificate files are missing;
  - the content library does not exist;
  - an option names a tag that does not exist in the Qlik Sense repository: [`--qliksensetag`](/reference/qseow#qliksensetag-must-exist), or [`--blur-sheet-tag` or `--exclude-sheet-tag`](/guide/concepts/sheet-blurring#a-blur-tag-must-exist);
  - the selection (`--appid`, `--qliksensetag`, `--collectionid`) matched no apps at all. Work was requested and none happened, so this is a failure, not a success with nothing to do.
- **A run in which every app failed.**
- **A run that stopped itself.** With [`--change-app-owner`](/guide/concepts/app-owner-change), Butler Sheet Icons stops if it cannot give an app back to its original owner. That exits with `1` even when earlier apps were processed, because an app may have been left with the wrong owner and needs your attention.

### What exits with 2 {#what-exits-with-2}

A run in which some of the work was done and some was not:

- **Some apps were processed and some failed.** One bad app does not stop the others: every selected app is still attempted. The log and the summary at the end say which apps failed, and why.
- **An app was only partly done.** One sheet that cannot be updated does not stop the others in its app either. If at least one sheet got its new thumbnail (or, for `remove-sheet-icons`, had its icon removed) and at least one could not, the app is **partly done**. A run whose only app was partly done exits with `2` too.

The [run card](/guide/concepts/run-card) ends with `RESULT  PARTIAL` for such a run, and counts the partly done apps separately: `apps  3 ok, 1 partial, 0 failed`.

What makes an app partly done, and what does not:

- **Sheets you left out on purpose do not count.** A sheet skipped by one of the `--exclude-sheet-…` options, or one that had no icon to remove, is not a failure. An app whose other sheets all succeeded was processed.
- **An app in which nothing could be done has failed.** If every sheet that was attempted failed, the app counts as failed, not partly done.
- **Some failures stop the whole app, and it counts as failed** however many sheets were finished before them: the connection to the Qlik Sense engine was lost, the thumbnails could not be uploaded, or no sheet could be matched to a thumbnail that was taken.

The sheets that were done stay done: their new thumbnails are in place. Running the app again redoes every sheet in it, including the ones that worked, which does no harm.

### A dry run

[`--dry-run`](/guide/concepts/dry-run) is graded the same way, on its planning: `0` when every app could be planned, `2` when some could not, and `1` when none could.

### Which apps failed?

The exit code says how the run went as a whole. If a program needs to know _which_ apps failed, have the run write a [JSON report](/guide/advanced/json-run-report) instead of searching the log.

### Exit code 141: the output pipe closed {#exit-code-141}

::: warning Requires BSI 5.0.0 or later
In earlier versions this situation produced a crash report and exit code `1`.
:::

A run whose output goes into a pipe that stops reading — `| head`, a pager you quit, `grep -m1` — ends with **141**. That is the usual convention on Linux and macOS for a program stopped by a closed pipe, `128 + 13`, where 13 is the `SIGPIPE` signal number. `ls | head` and most other tools report the same, and Butler Sheet Icons uses 141 on Windows too, for consistency.

**It is deliberately not `0`.** Piping to `head` usually cuts a run short rather than letting it finish, and the exit code is meant to tell a scheduler whether the run did its job. Reporting success for work that was abandoned would be misleading.

From BSI 6.0.0, a run that is working through apps does not break off where it is. It [stops cleanly first](/guide/advanced/crash-dumps#closed-log-stops-cleanly), the way Ctrl-C stops it, and then exits with `141`. With `--outputformat json`, only the log's pipe (standard error) does this: see [When the reader goes away](/guide/advanced/json-run-report#when-the-reader-goes-away).

In practice this affects almost nobody:

- **Running a command by hand** — you will never see it. The shell reports the exit code of the _last_ command in the pipeline, which is `head`, not Butler Sheet Icons.
- **In a script using `set -o pipefail`** — the pipeline is reported as failed, exactly as it would be for `ls | head` in the same script. If you want the script to carry on, check for 141 specifically, or do not use `pipefail` on that line.
- **In a scheduled task** — no change. A scheduled run writes to a log file or the console, not into a pipe that closes early.

No crash dump is written for this, and nothing is printed about it — see [Crash Dump Files](/guide/advanced/crash-dumps#a-closed-output-pipe-is-not-a-crash).

### If you run it from automation

If you run Butler Sheet Icons from a scheduled task, CI pipeline or shell script, read [Exit codes and job status](/guide/advanced/ci-cd#exit-codes-and-job-status) before upgrading.

For the log messages that accompany a non-zero exit code, see [Run failures and exit codes](/guide/troubleshooting#run-failures-and-exit-codes) in Troubleshooting.

## Detailed command references

Use these pages for complete, per-platform command details:

- QS Cloud: see the detailed reference at [/reference/qscloud](/reference/qscloud)
- QSEoW: see the detailed reference at [/reference/qseow](/reference/qseow)
- Browser: see the detailed reference at [/reference/browser](/reference/browser)
- Doctor: see the detailed reference at [/reference/doctor](/reference/doctor)

For browser cache locations, troubleshooting, and full browser command docs, see the dedicated [Browser Commands](/reference/browser) page.

For environment variables, see [Environment variables](/guide/concepts/environment-variables). For security and platform signing details, see [Security](/reference/security).

## Getting Help

For any command, use `--help` to see detailed options:

```bash
butler-sheet-icons --help
butler-sheet-icons qscloud --help
butler-sheet-icons qscloud create-sheet-icons --help
butler-sheet-icons qseow create-sheet-thumbnails --help
butler-sheet-icons browser --help
```

When you report a problem, include the version. `butler-sheet-icons --version` prints it, and a
run names it in its header, except that at `--log-level warn` or `error` the
`create-sheet-thumbnails` and `remove-sheet-icons` commands print no header and so show no
version; see [Log levels](/guide/concepts/run-card#log-levels). From BSI 5.4.0, a run refused
before it starts, because of a missing or misspelled option or a value BSI does not accept,
prints it on the line above the error; see
[When a run stops before the header](/guide/concepts/run-card#when-a-run-stops-before-the-header).
