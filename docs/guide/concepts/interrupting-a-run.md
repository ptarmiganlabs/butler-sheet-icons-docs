# Stopping a run part-way through

::: warning Requires BSI 5.0.0 or later
In earlier versions there was no signal handling at all. Pressing Ctrl-C, or stopping a
container, killed Butler Sheet Icons on the spot: no summary, and no record of which apps had
already been changed.
:::

A thumbnail run can take a long time. Fifty apps, a handful of sheets each, several seconds
per sheet to let it render — that is a job you start and walk away from. Sometimes you come
back and need to stop it: you pointed it at the wrong tag, someone needs the Sense server
left alone, or a scheduled job has to make way.

Stopping it is safe, and Butler Sheet Icons tells you where it got to.

## What happens when you press Ctrl-C

The run stops as soon as it can and then prints its normal end-of-run summary, covering the
apps it had already finished:

```
warn: SIGINT received. Stopping the run and reporting what has already been done - press Ctrl-C again to exit immediately.
info: Interrupted while processing app ded8d27d-53b1-4d46-8d4e-44f552aeb8bc - it was abandoned: The operation was aborted
info: Interrupted: stopping here. 12 of 15 app(s) were not started.

RESULT  INTERRUPTED
  apps          2 ok, 1 interrupted, 12 not started
  sheets        6 seen, 6 captured, 0 excluded
  thumbnails    6 sheet(s) given new thumbnails in content library "Sheet thumbnails"
```

`The operation was aborted` on that middle line is not a problem — it is how stopping works
under the bonnet, and it is reported at `info` rather than as an error for exactly that
reason. Nothing failed.

That summary is the reason this behaviour exists. Thumbnails are written to Qlik Sense as the
run proceeds, app by app, and **there is no undo**. Before, an interrupted run left you
guessing which apps had new thumbnails and which still had their old ones. Now the run tells
you, and the three counts say exactly what you are looking at:

| Count         | Meaning                                                                         |
| ------------- | ------------------------------------------------------------------------------- |
| `ok`          | Finished completely. New thumbnails are in Qlik Sense.                          |
| `interrupted` | Was being worked on when you stopped it. See below for what that leaves behind. |
| `not started` | Never touched. Exactly as they were.                                            |

The same three counts appear whichever output style you get. On a normal terminal Butler Sheet
Icons draws the summary as a card, where the line reads `INTERRUPTED after 3m 12s · 2 app(s) ok
· 1 interrupted · 12 not started`; piped to a file or a log collector it is the plainer block
shown above. The words and the numbers match. See [The Run Card](/guide/concepts/run-card) and
[The Live View](/guide/concepts/live-view) for the two output styles.

## What happens to the app it was in the middle of

For `create-sheet-thumbnails` on Qlik Sense Enterprise on Windows: **nothing is changed in that
app.**

That is not luck, it is the order of the work. Butler Sheet Icons captures every sheet in an
app first, and only then uploads the images and points the sheets at them. Stopping during
the capture means it never reaches the part that writes, so the app keeps the thumbnails it
already had.

::: warning Qlik Sense Cloud: the old thumbnail images may already be gone
On Qlik Sense Cloud, `create-sheet-thumbnails` deletes the images in the app's `thumbnails` media
folder — where its earlier runs put them — _before_ it captures new ones. The sheets keep pointing
at those images until the run uploads new ones and points the sheets at them. An app you stop
during the capture, which is where nearly all of the time goes, never gets that far: every sheet
whose thumbnail came from an earlier run is left pointing at an image that no longer exists.

Re-run the command on that app to give its sheets new thumbnails. This is tracked as
[issue #1217](https://github.com/ptarmiganlabs/butler-sheet-icons/issues/1217).
:::

::: warning `remove-sheet-icons` is different
The removal commands clear icons **one sheet at a time**, so an app that was being processed
when you stopped the run can be left part-way: some sheets cleared, the rest still with their
icons. The summary's `cleared` count tells you how many were done. Re-run the command on that
app to finish the job — clearing an icon that is already gone is harmless.
:::

::: tip With `--change-app-owner` (QSEoW)
If the run was [changing app owners](/guide/concepts/app-owner-change), the app it was in the
middle of is given back to its original owner before Butler Sheet Icons exits, together with any
of the login user's own objects the owner change moved. A second Ctrl-C, or the shutdown time
limit running out, cuts that short — see
[If Butler Sheet Icons is killed](/guide/concepts/app-owner-change#if-killed).
:::

## How long it takes

Well under a second in normal use — it does not sit and wait for the sheet it was capturing.

This matters most in a container. `docker stop` sends the stop signal and then kills the
container about ten seconds later whatever is happening, so a slow shutdown would lose you the
very summary you need. Butler Sheet Icons is designed around that deadline, and it does not
grow with your settings: a run using `--pagewait 45` stops just as quickly as one using the
default.

If shutdown somehow cannot finish, two things end it anyway:

- **Press Ctrl-C a second time**, or write a second `stop` if the run was started with
  [`--stop-on-stdin`](#stop-on-stdin). It exits immediately.
- **It gives up on its own after eight seconds**, prints whatever the summary holds by then,
  and exits — so an unattended container job is never left hanging.

## Stopping a run from another program {#stop-on-stdin}

::: warning Requires BSI 6.0.0 or later
Earlier versions do not have `--stop-on-stdin`, and stop with
`error: unknown option '--stop-on-stdin'`.
:::

Ctrl-C covers a person at a terminal, and `docker stop` covers a container. The third case is a
program that starts Butler Sheet Icons itself, such as a script, a scheduler or a service, and
later needs to stop the run.

On Linux and macOS that program can send SIGTERM. On Windows it cannot: one program has no way to
send another a Ctrl-C or a SIGTERM there, and the usual way to end a process kills Butler Sheet
Icons on the spot. There is then no summary and no report, and the browser is left behind.

`--stop-on-stdin` works on every platform. The run reads its standard input, and when the line
`stop` arrives it does what it does on the first Ctrl-C: it stops as soon as it can, closes the
browser, prints the summary of what it had done, and writes the
[JSON report](/guide/advanced/json-run-report) if you asked for one. It exits with `143`:

```
warn: Stop requested on standard input. Stopping the run and reporting what has already been done - write stop again to exit immediately.
```

What counts as a stop:

- **The line `stop`**, in upper or lower case, with or without spaces around it, and with either
  kind of line ending. Other lines are ignored, and the first of them gets a warning in the log.
- **A second `stop`** exits at once, like a second Ctrl-C.
- **Standard input closing before any `stop`.** This is how a run notices that the program that
  started it has gone: when that program ends or crashes, its end of the pipe closes with it.
  Without this, the run would carry on to the end with nobody left to read the result.

Standard input closing _after_ a stop changes nothing, whether the stop was a `stop`, a Ctrl-C or a
SIGTERM. When a run ends by itself it stops reading standard input, so a program that keeps the
pipe open does not hold it up.

### Keep standard input open until you want to stop {#stop-on-stdin-keep-open}

Because a closed standard input counts as a stop, your program must start the run with standard
input connected to a pipe that it keeps open. It writes `stop` only when it wants the run to stop.

::: code-group

```powershell [PowerShell]
$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = 'C:\butler-sheet-icons\butler-sheet-icons.exe'
$psi.Arguments = 'qseow create-sheet-thumbnails <your usual options> --stop-on-stdin'
$psi.UseShellExecute = $false
$psi.RedirectStandardInput = $true
$run = [System.Diagnostics.Process]::Start($psi)

# Later, when the run has to stop:
$run.StandardInput.WriteLine('stop')
$run.StandardInput.Flush()

$run.WaitForExit()
$run.ExitCode   # 143 if it was stopped
```

```python [Python]
import subprocess

run = subprocess.Popen(
    [
        "butler-sheet-icons", "qseow", "create-sheet-thumbnails",
        # ... your usual options ...
        "--stop-on-stdin",
    ],
    stdin=subprocess.PIPE,
    text=True,
)

# Later, when the run has to stop:
run.stdin.write("stop\n")
run.stdin.flush()

exit_code = run.wait()  # 143 if it was stopped; 0, 1 or 2 if it finished first
```

```js [Node.js]
import { spawn } from 'node:child_process';

const run = spawn(
    'butler-sheet-icons',
    ['qseow', 'create-sheet-thumbnails', /* your usual options */ '--stop-on-stdin'],
    { stdio: ['pipe', 'inherit', 'inherit'] }
);

run.on('exit', (code) => console.log(`exit code ${code}`)); // 143 if it was stopped

// Later, when the run has to stop. Do not call run.stdin.end() before then.
run.stdin.write('stop\n');
```

```bash [Bash]
# To try it by hand: send a stop after 20 seconds, and keep the pipe open after it
(sleep 20; echo stop; sleep 60) |
  ./butler-sheet-icons qseow create-sheet-thumbnails <your usual options> --stop-on-stdin
```

:::

::: warning In Python, not `subprocess.run()` and not `communicate()`
`subprocess.run(..., stdin=subprocess.PIPE)` and `Popen.communicate()` close standard input as soon
as the run starts. With `--stop-on-stdin` that is a stop, and the run ends before it has done
anything. Use `Popen` as above, and keep `run.stdin` open.
:::

### If your program goes away {#if-your-program-goes-away}

If your program crashes or is killed, its end of the pipe closes, and the run stops cleanly with
`143`, as if your program had written `stop`.

You do not need `--stop-on-stdin` for that if your program reads the run's log through a pipe. From
BSI 6.0.0, a run whose log is closed [stops in the same clean way](/guide/advanced/crash-dumps#a-closed-output-pipe-is-not-a-crash),
and exits with `141`.

A program that holds both pipes closes both when it goes away, and the exit code can then be either
`143` or `141`, depending on which of the two the run notices first. Treat both as "stopped because
my program went away". With `--outputformat json`, the report
[says which of them it was](/guide/advanced/json-run-report#what-stopped-the-run).

### Where it cannot be used

- **At a terminal.** Ctrl-C already works there, so the run refuses `--stop-on-stdin` with an error
  rather than read what you type.
- **With interactive mode** (`-i`), which reads your answers from standard input. The run refuses
  the combination.
- **In a run that nothing feeds.** A scheduled task or cron job that starts Butler Sheet Icons
  directly has nothing connected to its standard input, so `--stop-on-stdin` stops the run the
  moment it starts. Turn it on only where a program of your own starts the run and holds the pipe.
- **In Docker without `docker run -i`.** Without `-i` the container's standard input is closed from
  the start, and the run stops at once. With `--outputformat json`,
  [leave out `-t`](/guide/advanced/json-run-report#docker-without-t).

All four run commands have the option, dry runs included: `create-sheet-thumbnails` and
`remove-sheet-icons`, on both [QSEoW](/reference/qseow) and [QS Cloud](/reference/qscloud). Each has
its own environment variable: `BSI_QSEOW_CST_STOP_ON_STDIN`, `BSI_QSEOW_RSI_STOP_ON_STDIN`,
`BSI_QSCLOUD_CST_STOP_ON_STDIN` and `BSI_QSCLOUD_RSI_STOP_ON_STDIN`.

::: warning Do not put it in a `.env` file that scheduled runs read
Set to `true` there, it makes every one of those runs stop as soon as it starts.
:::

### A stop before the first app

A `stop` that arrives while the run is still connecting to Qlik Sense and choosing its apps ends it
at once with `143`, the same as a Ctrl-C at that point. There is no summary, because nothing has
been done yet. With `--outputformat json` the report is still written, and says that the run was
interrupted.

## Exit codes

Butler Sheet Icons follows the standard shell convention, so a scheduler or CI job can tell an
interrupted run apart from a failed one:

| How the run ended                                                                    | Exit code |
| ------------------------------------------------------------------------------------ | --------- |
| Stopped with Ctrl-C (SIGINT)                                                         | `130`     |
| Stopped with SIGTERM, or with `stop` on [standard input](#stop-on-stdin)             | `143`     |
| Terminal closed or connection dropped                                                | `129`     |
| Stopped because the program reading its log closed it (BSI 6.0.0 or later)           | `141`     |

These sit alongside `0` (everything worked), `1` (nothing succeeded) and `2` (only part of the work
was done, BSI 6.0.0 or later). The full list is in the
[command reference](/reference/commands#exit-codes).

`129` is the one to expect when a terminal window is closed or an SSH session drops mid-run.
Butler Sheet Icons treats that like any other stop: it shuts the browser down and reports what
it had done.

`143` is the one to watch for in a container or an orchestrator: `docker stop`,
`kubectl delete pod` and a Kubernetes rolling update all send `SIGTERM`. A job that reports
`143` was **stopped**, not broken — no Qlik Sense server to investigate, no credentials to
check. Re-run it and it will pick the work up from scratch. A run stopped with
[`--stop-on-stdin`](#stop-on-stdin) exits with `143` too, so a program that stops runs gets the same
answer on Windows as it gets from SIGTERM on Linux.

An interrupted run never exits `0`, even when nothing went wrong before you stopped it. It did
not do the job you asked for, and a scheduler must not be told otherwise.

## What is cleaned up

Whatever it was doing, Butler Sheet Icons closes the browser it was driving and releases its
engine session.

On Qlik Sense Enterprise on Windows there is one loose end it cannot tidy. Signing the web
session out needs the browser, and stopping the run is what closes the browser — so an
interrupted run leaves that session on the server until Qlik Sense times it out. The run says
so, once, at the end:

```
info: QSEOW: The run was interrupted before the browser session could be logged out. Qlik Sense will release it when it times out.
```

It is worth knowing because Qlik Sense limits how many sessions one user may hold at a time.
Stopping a run repeatedly in quick succession can leave enough sessions behind to make the next
run fail to sign in — see [Too many sessions active in parallel](/guide/troubleshooting#too-many-sessions-active-in-parallel).
They clear themselves; if you need them gone sooner, an administrator can end them from the QMC.

If you are watching the [live run view](/guide/concepts/live-view), the progress display
collapses and your terminal is handed back with the cursor where it belongs — the same as
when a run finishes normally.

## What it does not do

Stopping a run does not undo anything. Apps reported as `ok` keep their new thumbnails; there
is no rollback, and none is planned. If you stopped a run because it was pointed at the wrong
apps, you will need to put those apps' thumbnails back yourself.

Nor is there anything to resume. Butler Sheet Icons does not remember where it got to between
runs. To finish the job, run the same command again — apps that already have their new
thumbnails are simply done again, harmlessly. To do only what is left, name the remaining apps
with `--appid`.
