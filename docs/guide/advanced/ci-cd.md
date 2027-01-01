# CI/CD Integration

Automate sheet thumbnail updates as part of your build and release flows.

Butler Sheet Icons (BSI) is designed to run headless on Windows, macOS, Linux, or in Docker — making it a good fit for CI/CD systems like GitHub Actions, GitLab CI, Azure DevOps, Jenkins, or Kubernetes-based runners.

## Why use BSI in pipelines

- Cross-platform binaries and an official Docker image
- Headless browser automation suitable for build agents
- Works with both Qlik Sense Cloud and QSEoW
- Full control via CLI and environment variables

## Prerequisites

Depending on target platform:

- QS Cloud:
  - API key created in your tenant.
  - Service account (logon user) present in Qlik Cloud.
- QSEoW (client-managed):
  - Exported certificates (`client.pem`, `client_key.pem`).
  - Content library exists (default is “Butler sheet thumbnails” unless overridden).

General:

- Use environment variables for credentials/secrets (see Environment Variables).
- If behind a proxy, set `http_proxy` and `https_proxy`.

## Provide inputs securely

BSI supports environment variables for all options using the pattern `BSI_<COMMAND>_<SUBCOMMAND_ABBREVIATION>_<PARAMETER_NAME>`. Store secrets (API keys, passwords) in your CI system’s secret store and map them to environment variables at runtime. Command-line flags override env vars when both are present.

Related: See the Environment Variables page for the full naming scheme and examples.

## Run BSI in Docker (recommended for CI)

The official image `ptarmiganlabs/butler-sheet-icons` mirrors the capabilities of the pre-built binaries.

### Show help (sanity check)

```bash
docker run -it --rm ptarmiganlabs/butler-sheet-icons:latest --help
```

### QSEoW: update app icons from a container

Mount a host directory with QSEoW certificates and the output image directory, then run the command. The example below comes from the README and can be adapted to your CI runner paths and secrets.

```bash
docker run -it --name butler-sheet-icons \
	-v /path/to/img:/nodeapp/img \
	-v /path/to/cert:/nodeapp/cert \
	--rm ptarmiganlabs/butler-sheet-icons:latest \
	qseow create-sheet-thumbnails \
		--loglevel info \
		--host $BSI_HOST \
		--appid $BSI_APP_ID \
		--apiuserdir 'Internal' \
		--apiuserid sa_api \
		--logonuserdir $BSI_LOGON_USER_DIR \
		--logonuserid $BSI_LOGON_USER_ID \
		--logonpwd $BSI_LOGON_PWD \
		--contentlibrary $BSI_CONTENT_LIBRARY \
		--pagewait 5 \
		--secure true \
		--imagedir ./img \
		--includesheetpart 2 \
		--headless true
```

Notes:

- Certificates must be present in the mounted `/nodeapp/cert` path if you don’t override locations.
- Ensure the content library exists before the run.

### QS Cloud: update app icons (and/or collections) from a container

```bash
docker run -it --name butler-sheet-icons \
	-v /path/to/img:/nodeapp/img \
	--rm ptarmiganlabs/butler-sheet-icons:latest \
	qscloud create-sheet-thumbnails \
		--tenanturl $BSI_CLOUD_TENANT_URL \
		--apikey $BSI_CLOUD_API_KEY \
		--logonuserid $BSI_CLOUD_LOGON_USERID \
		--logonpwd $BSI_CLOUD_LOGON_PWD \
		--collectionid $BSI_CLOUD_COLLECTION_ID \
		--includesheetpart 2 \
		--appid $BSI_CLOUD_APP_ID \
		--pagewait 10 \
		--headless true
```

Tip: When working with published apps in Qlik Cloud, only private sheets can be updated. If needed, use exclusion/blur status filters to avoid access errors (see Sheet Exclusion and Sheet Blurring pages).

## Running the stand-alone binary on agents

You can also run the pre-built binary on Windows, macOS, or Linux runners. Set env vars in the job, then call BSI with minimal flags.

::: code-group

```powershell [PowerShell]
# QS Cloud example with env vars
$env:BSI_QSCLOUD_CST_TENANTURL = 'tenant.eu.qlikcloud.com'
$env:BSI_QSCLOUD_CST_APIKEY = '<secret_api_key>'
$env:BSI_QSCLOUD_CST_LOGON_USER_ID = 'user@example.com'
$env:BSI_QSCLOUD_CST_LOGON_PWD = '<secret_pwd>'
$env:BSI_QSCLOUD_CST_APP_ID = '<app_id>'

butler-sheet-icons qscloud create-sheet-thumbnails
```

```bash [Bash]
# QS Cloud example with env vars
export BSI_QSCLOUD_CST_TENANTURL='tenant.eu.qlikcloud.com'
export BSI_QSCLOUD_CST_APIKEY='<secret_api_key>'
export BSI_QSCLOUD_CST_LOGON_USER_ID='user@example.com'
export BSI_QSCLOUD_CST_LOGON_PWD='<secret_pwd>'
export BSI_QSCLOUD_CST_APP_ID='<app_id>'

butler-sheet-icons qscloud create-sheet-thumbnails
```

:::

## Artifacts and outputs

BSI saves screenshots and thumbnails to the `img` directory, or to the one given with `--imagedir`. [The image directory](/guide/concepts/image-directory) says what is in it, and that BSI does not delete anything there.

In CI, you can upload pictures from it as a build artifact for review or auditing.

::: warning Don't upload the whole directory
It also holds pictures of the login page with the user name and the password field filled in, and readable pictures of sheets that are [blurred](/guide/concepts/sheet-blurring) in Qlik Sense. Choose the files to upload, and make sure that only the right people can open the artifact.
:::

## Network and proxy

If your runners must use a proxy for outbound access (e.g., to download a browser on first run), set standard proxy env vars:

```bash
export http_proxy='http://username:password@proxy.example.com:port'
export https_proxy='http://username:password@proxy.example.com:port'
```

## Exit codes and job status

::: danger Action may be required — requires BSI 4.0.0 or later
This change can turn a scheduled job that always reported success into one that reports failure. That is intended, but read this before upgrading so it does not surprise you at 3am.
:::

Until BSI 4.0.0, Butler Sheet Icons always exited with `0`. A run in which every app failed finished with the same exit code as a run in which everything worked — the only way to tell them apart was to read the log. A pipeline step that checked the exit code was, in effect, checking nothing.

BSI now exits with something other than `0` whenever it did not do everything it was asked to do. From BSI 6.0.0 the code also says how much was done: `1` means nothing succeeded, and `2` means some of the work was done and some could not be. See [Exit codes](/reference/commands#exit-codes) for exactly what counts as what.

If a program needs to know _which_ apps failed, have the run write a [JSON report](/guide/advanced/json-run-report) instead of searching the log.

### Before you upgrade

**If you only run BSI interactively, there is nothing to do** — the exit code is not something you normally see.

**If you run it from automation, check what your job does with a non-zero exit code.** Most schedulers treat it as a failed job and may raise an alert, stop the pipeline, or skip later steps.

Run your existing command once by hand after upgrading and inspect the exit code:

::: code-group

```powershell [PowerShell]
butler-sheet-icons qscloud create-sheet-thumbnails --tenanturl $env:BSI_TENANT_URL --apikey $env:BSI_API_KEY
Write-Host "exit code: $LASTEXITCODE"
```

```bash [Bash]
butler-sheet-icons qscloud create-sheet-thumbnails --tenanturl "$BSI_TENANT_URL" --apikey "$BSI_API_KEY"
echo "exit code: $?"
```

:::

**If it returns `1` or `2`, that is a real problem that was already happening** — it was simply invisible before. Read the log for the messages listed in [Run failures and exit codes](/guide/troubleshooting#run-failures-and-exit-codes) and fix the underlying cause.

If you need the job to keep running while you investigate, most schedulers let you ignore a step's exit code. Treat that as temporary: the exit code is telling you that sheet icons are not being updated the way you asked.

### Retrying a failed run

An app is saved once, after all its sheets have been dealt with. If that save fails, nothing about the app changes and its sheets keep the icons they had, so re-running is a clean retry rather than a resume. See [How it works](/guide/concepts/how-it-works#what-happens-at-each-step).

## Upgrading to 6.0.0 {#upgrading-to-6-0-0}

BSI 6.0.0 changes some things that a scheduled job can depend on. Go through this section before you upgrade a server that runs BSI unattended.

### A partly failed run exits with `2` {#upgrading-exit-code-2}

::: danger Action may be required
A run in which **some** apps failed used to exit with `1`. From 6.0.0 it exits with `2`. So does a run in which an app was only partly done, even if it is the only app: a run over one app in which 11 of 12 sheets got their thumbnail used to exit with `1`, and now exits with `2`.
:::

**If your job treats every exit code other than `0` as a failure, there is nothing to do.** That is how most schedulers and CI systems behave by default, and `2` is not `0`.

**If a script checks for `1` specifically, update it.** For example, a script that retries a run when the exit code is `1` no longer retries a partly failed run. Decide what `2` should mean for you. Usually it is "some apps need attention, but the run was worth doing":

::: code-group

```powershell [PowerShell]
.\butler-sheet-icons.exe qseow create-sheet-thumbnails --host $env:BSI_HOST --qliksensetag "Nightly thumbnails"
switch ($LASTEXITCODE) {
    0 { Write-Host "All apps updated" }
    2 { Write-Host "Some apps could not be updated - check the log" }
    default { Write-Host "Run failed (exit code $LASTEXITCODE)"; exit $LASTEXITCODE }
}
```

```bash [Bash]
./butler-sheet-icons qseow create-sheet-thumbnails --host "$BSI_HOST" --qliksensetag "Nightly thumbnails"
code=$?
case $code in
    0) echo "All apps updated" ;;
    2) echo "Some apps could not be updated - check the log" ;;
    *) echo "Run failed (exit code $code)"; exit $code ;;
esac
```

:::

### An app tag that does not exist stops the run {#upgrading-app-tag}

On QSEoW, check every job that passes `--qliksensetag`, on the command line or in `BSI_QSEOW_CST_QLIKSENSE_TAG` (`create-sheet-thumbnails`) or `BSI_QSEOW_RSI_QLIKSENSE_TAG` (`remove-sheet-icons`):

- **A job that also passes `--appid`** used to succeed while its tag did not exist: it processed the named apps and nothing else. From 6.0.0 it fails with exit code `1`, and processes no app at all.
- **A job without `--appid`** already failed, with `No apps to process`. It still fails, now earlier and with a message that names the tag.

To find out before the next scheduled run, run the job's command once with `--dry-run` after upgrading. If it stops at the tag check, correct the tag name, create the tag in the QMC and put it on the apps, or remove the option. See [The tag must exist](/reference/qseow#qliksensetag-must-exist).

### A sheet tag that does not exist stops the run {#upgrading-sheet-tags}

On QSEoW, a job that passes `--blur-sheet-tag` or `--exclude-sheet-tag` (`BSI_QSEOW_CST_BLUR_SHEET_TAG`, `BSI_QSEOW_CST_EXCLUDE_SHEET_TAG`) with a tag that does not exist, for example one renamed in the QMC since the job was set up, used to succeed. From 6.0.0 it fails with exit code `1`, before its first app.

To find out before the next scheduled run, run the job's command once with `--dry-run` after upgrading. If it stops at the tag check, correct the tag name, create the tag, or remove the option. See [A blur tag must exist](/guide/concepts/sheet-blurring#a-blur-tag-must-exist).

### Logon credentials alongside `--skip-login` stop a Qlik Sense Cloud run {#upgrading-cloud-skip-login}

A Qlik Sense Cloud job that uses `--skip-login` (or `BSI_QSCLOUD_CST_SKIP_LOGIN=true`) and also passes `--logonuserid` or `--logonpwd`, on the command line or in an environment variable, used to succeed with a warning. From 6.0.0 it fails with exit code `1`.

Remove the two credentials from the job. Nothing else about the run changes, since they were never used. A job needs this if its log, from a run with 5.3.0 or later, has a warning that starts with `CLOUD: --skip-login is set`.

To find out before the next scheduled run, run the job's command once with `--dry-run` after upgrading, from the same folder and with the same environment. If a credential is still set anywhere, it stops before it connects to the tenant. See [Logon credentials are refused alongside `--skip-login`](/guide/configuration/qlik-sense-cloud#skip-login-refuses-logon-credentials).

### `browser uninstall-all` reads its log level from another variable {#upgrading-uninstall-all-log-level}

The variable is now `BSI_BROWSER_UIA_LOG_LEVEL`. The old name, `BS_BROWSER_UIA_LOG_LEVEL`, lacked the `I` and is no longer read. Nothing fails if a job still sets it: the command logs at the default level instead.

Search for `BS_BROWSER_UIA_LOG_LEVEL` wherever a variable can be set, and rename what you find:

- the scheduler's job definition, or the script that starts the command;
- the environment of the shell or the Docker container;
- a `.env` file in the folder the command runs from.

Do not run `browser uninstall-all` just to test the variable: it removes every browser in the cache. See [The log level variable was renamed in 6.0.0](/reference/browser#uninstall-all-log-level-variable).

## What stays the same when you upgrade {#what-stays-the-same-when-you-upgrade}

A scheduled task, a pipeline or a container definition that runs Butler Sheet Icons depends on how it is called. From BSI 6.0.0 on, the version number tells you when that can change.

- **A new major version** (the first number changes, for example from 6.4.0 to 7.0.0) can change something you have scripted. The [release notes](https://github.com/ptarmiganlabs/butler-sheet-icons/releases) list every such change under **BREAKING CHANGES**, and say what to do about it. Read them before you upgrade.
- **Any other release** (from 6.0.0 to 6.1.0, or from 6.1.0 to 6.1.1) keeps the commands, options and environment variables you use, what each of them does, and what every exit code means. The one exception is a bug fix: a value that was accepted by mistake, and never did what the documentation says, can be refused. The release notes say when that happens.

### What you can rely on {#what-you-can-rely-on}

These change only in a major version:

- **Command names, and their other names.** For example `qseow create-sheet-icons`, which is another name for `qseow create-sheet-thumbnails`.
- **Option names**, in their long and short forms.
- **Environment variable names.** That covers the variable that goes with each option, such as `BSI_QSEOW_CST_HOST` for `--host`, and the other `BSI_` variables on the [Environment variables](/guide/concepts/environment-variables) and [Crash dumps](/guide/advanced/crash-dumps) pages, such as `BSI_OUTPUT` and `BSI_CRASH_DUMP_DIR`. It also covers four variables that other tools define and Butler Sheet Icons honours: `NO_COLOR` and `FORCE_COLOR` for [colour in the log](/guide/concepts/environment-variables#output-and-interaction), `PUPPETEER_EXECUTABLE_PATH` for [the browser to use](/guide/concepts/browser-detection-and-environment-variables), and `PUPPETEER_CACHE_DIR` for [where downloaded browsers are kept](/guide/advanced/browser-cache-directory).
- **The values an option accepts.** A value is removed only in a major version. A new value, such as a newly supported Qlik Sense release for `--sense-version`, can arrive in any release. A Qlik Sense release that is [past its support](/reference/supported-versions#support-window) is still accepted, with a warning, until a major version takes it out.
- **Which options you must give.** An option that you can leave out today does not become required outside a major version.
- **What an option does when you leave it out.** Its default stays the same, with one exception: `--sense-version`. Before BSI 6.3.0 it defaulted to the newest Qlik Sense release that Butler Sheet Icons knew. From 6.3.0 it defaults to `auto`, and the server says which release it runs. If the server can't say, the newest known release is assumed, and that changes when support for a newer one is added. To keep it fixed, set `--sense-version`, or `BSI_QSEOW_CST_SENSE_VERSION`, to your server's release. See [Supported versions](/reference/supported-versions#version-selection).
- **Exit codes and what they mean.** A situation that exits with a code today keeps that code. See [Exit codes](/reference/commands#exit-codes).
- **Where the output goes.** The log, and with `--outputformat json` the report, stay on the stream they use today.

A default that is a keyword keeps its name, but what it picks can change with the release. `--browser-version` defaults to [`recommended`](/guide/concepts/browser-management#what-recommended-points-at), the browser build that the release was tested with, so a new release can bring a newer Chrome.

The [JSON report](/guide/advanced/json-run-report) has a version number of its own, `schemaVersion`, and its own rules for staying compatible. See [Keeping a program working across versions](/guide/advanced/json-run-report#keeping-a-program-working-across-versions).

### What can change in any release {#what-can-change-in-any-release}

Do not build a script on these. Any release can change them, a bug-fix release included:

- **The wording of log lines and messages**, their order and their colours. To tell how a run went, check its exit code or use `--outputformat json`, rather than searching the log for a phrase.
- **The plan shown before a run and the summary shown after it.** They are written for people to read, and their layout changes.
- **The files and folders written under `--imagedir`**: their names, and how they are laid out.
- **The contents of crash dumps.**

### What a release can add

Any release can add commands, options, environment variables, values that an option accepts, and exit codes for situations that did not exist before. Nothing you already use changes when that happens, so a script keeps working as long as it does not depend on there being nothing new. For example, a script that reads the JSON report should ignore fields it does not know.

## Troubleshooting in CI

- Use `--headless true` (default) on build agents. Consider `--headless false` only for local debugging.
- For QSEoW, leave `--sense-version` out: from BSI 6.3.0, the server says which release it runs. With an earlier version, name your server's release. See [Supported versions](/reference/supported-versions#version-selection).
- In Qlik Cloud, updating published apps affects only private sheets—use sheet status filters to avoid “Access denied”.
- A non-zero exit code is now meaningful — see [Exit codes and job status](#exit-codes-and-job-status) above.

## Related

- [What stays the same when you upgrade](#what-stays-the-same-when-you-upgrade): what a script can rely on across releases
- [Exit codes](/reference/commands#exit-codes): what each exit code means, and what counts as a failure
- [JSON Run Report](/guide/advanced/json-run-report): which apps were updated, for a program to read
- [Stopping a run from another program](/guide/concepts/interrupting-a-run#stop-on-stdin): a clean stop that works on Windows too
- [Environment variables](/guide/concepts/environment-variables): naming scheme and examples
- [Docker usage](/guide/advanced/docker): tips and troubleshooting for running BSI in containers
- [Sheet exclusion](/guide/concepts/sheet-exclusion) and [Sheet blurring](/guide/concepts/sheet-blurring): control visibility vs. privacy in pipelines
- [Troubleshooting](/guide/troubleshooting): symptom-based diagnosis
