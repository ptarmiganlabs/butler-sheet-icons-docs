# Sheet Blurring

Create blurred versions of sheet thumbnails to hide sensitive details while keeping overall layout context. Butler Sheet Icons (BSI) can blur selected sheets using flexible filters and a configurable blur intensity.

- Works with both Qlik Sense Cloud and Qlik Sense Enterprise on Windows (QSEoW).
- Blurred images are generated for all sheets and saved to disk alongside regular thumbnails. If a sheet matches any blur filter, its blurred image is set as the sheet icon.

::: warning The image directory holds unblurred images too
Blurring hides a sheet in Qlik Sense, not on the computer that runs Butler Sheet Icons. The image directory keeps the regular thumbnail next to the blurred one. From BSI 6.0.1 it can also hold an unblurred [picture of a sheet that could not be captured](/guide/troubleshooting#picture-of-a-failed-sheet).
:::

## When to use blurring

Consider blurring when:

- Thumbnails may reveal sensitive data (financials, PII, etc.).
- You want to visually differentiate public/published vs. private/development sheets.
- You need to obscure details but still show the general layout/structure.

## What sheets to blur

Filters mirror the exclusion options but use the `--blur-sheet-...` prefix. You can combine multiple filters; they’re additive.

Available in QS Cloud and QSEoW:

- `--blur-sheet-number <numbers...>`
  Blur by position in the app (1 = first sheet). Example: `--blur-sheet-number 1 3 5`. Sheet numbers come from the sheets' display order — see [How sheet numbers are decided](/guide/concepts/sheet-exclusion#how-sheet-numbers-are-decided).
- `--blur-sheet-title <titles...>`
  Blur by exact sheet title. Titles with spaces must be quoted.
- `--blur-sheet-status <status...>`
  Blur by status. Valid values: `public`, `published`.

QSEoW only:

- `--blur-sheet-tag <value...>`
  Blur sheets that have one or more specified tags (set in QMC > App objects). Tags don’t exist for individual sheets in QS Cloud.

::: warning Sheet numbers were matched incorrectly before BSI 4.0.0
In earlier versions `--blur-sheet-number` blurred sheets you had not selected — only the last number you listed was used, and it was matched as a text fragment rather than as a whole sheet number. `--blur-sheet-number 12` also blurred sheets 1 and 2.

`--blur-sheet-title`, `--blur-sheet-status` and `--blur-sheet-tag` were not affected. See [Listing several sheet numbers](/guide/concepts/sheet-exclusion#listing-several-sheet-numbers) for the full description, and [Sheets you did not select were skipped or blurred](/guide/troubleshooting#sheets-you-did-not-select-were-skipped-or-blurred) for what to check and re-run.
:::

## Blur intensity

Control blur strength with `--blur-factor <factor>`.

- **Range: 1–100.** 1 is the lightest blur, 100 the heaviest.
- **Default: 5.** Choose a value that balances privacy with recognizability.

Two things are worth knowing before you pick a value:

- **A value above 100 is accepted but capped at 100.** `--blur-factor 1000` runs without an error or a warning and produces exactly the same image as `--blur-factor 100`.
- **`--blur-factor 0` does not mean "no blur".** Values below 1 are treated as 1, so the lightest blur you can ask for is 1. To leave a sheet unblurred, do not select it with any of the `--blur-sheet-...` filters.

A value that is not a non-negative whole number is rejected before Butler Sheet Icons connects to Qlik Sense:

```
error: option '--blur-factor <factor>' argument 'abc' is invalid. Blur factor must be a non-negative integer.
```

### Blur effect examples

The first row is the unmodified thumbnail, shown for comparison — it is not a `--blur-factor` value.

| Blur Factor | Result                                                           |
| ----------- | ---------------------------------------------------------------- |
| Not blurred | ![Unblurred sheet thumbnail](/images/blur-factor-0.png "Thumbnail with no blur applied") |
| 5           | ![Sheet thumbnail with light blur](/images/blur-factor-5.png "Light blur applied")    |
| 10          | ![Sheet thumbnail with medium blur](/images/blur-factor-10.png "Medium blur applied") |

## Examples

### QSEoW (client-managed)

Blur specific sheets by number and title, and set a blur factor:

::: code-group

```bash [Bash]
butler-sheet-icons qseow create-sheet-thumbnails \
  --host <server> \
  --appid <app-id> \
  --apiuserdir Internal \
  --apiuserid sa_api \
  --logonuserdir <dir> \
  --logonuserid <user> \
  --logonpwd <pwd> \
  --prefix form \
  --blur-sheet-number 2 4 \
  --blur-sheet-title "Financial Dashboard" \
  --blur-factor 5 \
  --sense-version 2024-May
```

```powershell [PowerShell]
butler-sheet-icons qseow create-sheet-thumbnails `
  --host <server> `
  --appid <app-id> `
  --apiuserdir Internal `
  --apiuserid sa_api `
  --logonuserdir <dir> `
  --logonuserid <user> `
  --logonpwd <pwd> `
  --prefix form `
  --blur-sheet-number 2 4 `
  --blur-sheet-title "Financial Dashboard" `
  --blur-factor 5 `
  --sense-version 2024-May
```

:::

Tip: Use tags in QSEoW to target sheets, then pass `--blur-sheet-tag "🔒 Contains sensitive data"`.

### QS Cloud

When updating a published app, you can blur all published (and/or public) sheets:

::: code-group

```bash [Bash]
butler-sheet-icons qscloud create-sheet-thumbnails \
  --tenanturl <tenant> \
  --apikey <api-key> \
  --logonuserid <user> \
  --logonpwd <pwd> \
  --appid <app-id> \
  --blur-sheet-status published \
  --blur-sheet-number 1 \
  --blur-factor 5
```

```powershell [PowerShell]
butler-sheet-icons qscloud create-sheet-thumbnails `
  --tenanturl <tenant> `
  --apikey <api-key> `
  --logonuserid <user> `
  --logonpwd <pwd> `
  --appid <app-id> `
  --blur-sheet-status published `
  --blur-sheet-number 1 `
  --blur-factor 5
```

:::

## Files on disk

- BSI captures screenshots and stores thumbnails per app and platform (Cloud/QSEoW).
- Blurred images are saved with a `-blurred` suffix next to the regular thumbnails.


## Blurring by tag

::: warning Requires BSI 4.1.0 or later
`--blur-sheet-tag` was accepted on the command line long before it did anything. On client-managed Qlik Sense nothing ever asked Qlik Sense which sheets carried the tag, so no sheet was ever blurred because of it.
:::

On client-managed Qlik Sense (QSEoW), `--blur-sheet-tag` now works: sheets carrying the named tag get a blurred thumbnail, exactly as with `--blur-sheet-number`, `--blur-sheet-title` or `--blur-sheet-status`.

If you are upgrading from 4.0.0, note that each run used to log this line:

```
--blur-sheet-tag is not yet implemented for QSEoW and will be ignored.
```

**That warning is gone.** If you built a monitoring rule or a log filter matching it, the rule will stop firing — remove it.

::: tip Tagging is a Qlik Sense feature
Tags are applied to sheets in Qlik Sense itself, not in Butler Sheet Icons. Any sheet carrying the tag you name is blurred, which makes this the easiest filter to maintain when the set of sensitive sheets changes often — no command line has to be edited.
:::

### A blur tag must exist {#a-blur-tag-must-exist}

::: warning Changed in BSI 6.0.0
Before 6.0.0, a tag that did not exist, because it was misspelled or had been renamed in the QMC, simply matched no sheet. No sheet was blurred, **readable thumbnails of the sheets you meant to hide were uploaded**, and the run reported success.
:::

From 6.0.0, Butler Sheet Icons checks every tag named by `--blur-sheet-tag` before it opens the first app. If one does not exist in the Qlik Sense repository, the run does not start: nothing is captured or uploaded, and the exit code is `1`. A [dry run](/guide/concepts/dry-run) makes the same check, so you can find the mistake before the real run does.

The log says which tag was not found, and lists the tags that do exist, so that a misspelling is easy to spot:

```text
error: --blur-sheet-tag names a tag that does not exist in the Qlik Sense repository: "Confidental". Without it the sheets it should blur would get readable thumbnails, so the run was not started.
error: Tags that exist in the Qlik Sense repository (3): "❌excludeSheetThumbnailUpdate", "Confidential", "Finance".
error: Check the spelling of the tag, or create it in the QMC (Tags) and put it on the sheets (App objects). If the tag is there, check that the account named by --apiuserdir/--apiuserid may read it.
```

At most 25 tags are listed. On a site with more, the line ends with how many were left out.

#### What is checked, and what is not

The check asks one question: is there a tag with this name in the QMC, under **Tags**? It does not ask whether a sheet in a particular app carries the tag.

- **A tag that is on sheets in some of your apps and not in others is fine.** For each app, the log says how many sheets carried it:

  ```text
  info: Sheets carrying a tag named by --blur-sheet-tag: 0 (tags: Confidential)
  ```

- **The repository is asked as the API user**, the account named by `--apiuserdir` and `--apiuserid`. If Qlik Sense security rules keep that account from reading a tag, the tag counts as missing even though you can see it in the QMC, because Butler Sheet Icons could not find the sheets that carry it either. Let the account read the tag, or use an account that can.
- **Upper and lower case do not matter.** `finance` finds a tag named `Finance`.
- **A value made only of spaces counts as a tag name**, and no tag can have it. A stray space in `set BSI_QSEOW_CST_BLUR_SHEET_TAG= ` in a Windows batch file, or `BSI_QSEOW_CST_BLUR_SHEET_TAG=" "` in a `.env` file, now stops the run. Remove the variable, or the space.
- **If the repository cannot be asked**, for example because the repository service does not answer, the run does not start either.

Sheet numbers and titles are not checked this way, because blurring sheet 5 across a set of apps where some have fewer sheets is a normal thing to do. The run tells you about those instead: see [A number or title that matches no sheet](#no-matching-sheet).

On Qlik Sense Cloud nothing changes. Sheets cannot be tagged there, and both tag options are ignored with a warning.

## A number or title that matches no sheet {#no-matching-sheet}

::: warning Requires BSI 6.1.0 or later
In earlier versions, nothing tells you. A spelling mistake in `--blur-sheet-title` looks just like a run where everything went well, but **the sheet you wanted to blur gets a readable thumbnail**. Check the options in a [dry run](/guide/concepts/dry-run): if a blur option matched nothing, no row in the `Would do` column says `blurred`.
:::

`--blur-sheet-number`, `--blur-sheet-title`, `--exclude-sheet-number` and `--exclude-sheet-title` pick sheets by their number or title. For each app, the log names the numbers and titles that match none of its sheets. At the end of the run, the `RESULT` block names the ones that matched no sheet in any app:

```text
app 1/2  11111111-1111-4111-8111-111111111111
  "Sales" -- 3 sheet(s), published
  no sheet matches --blur-sheet-title "Salse"
  ...
app 2/2  22222222-2222-4222-8222-222222222222
  "Finance" -- 2 sheet(s), published
  no sheet matches --blur-sheet-title "Margins", "Salse"
  ...
RESULT  ok
  apps          2 ok, 0 failed
  sheets        5 seen, 5 captured (1 blurred), 0 excluded
  NO MATCH      --blur-sheet-title "Salse" matched no sheet in any of the 2 apps checked
  ...
```

In this example, the sheet `Margins` is in the Sales app only. That is normal when the same options are used for several apps, so the end of the run does not mention it. `Salse` is in neither app, so it is most likely a mistake.

- **The lines at the end are warnings.** They are printed at `--log-level warn` too, where the rest of the `RESULT` block is not, and also with [`BSI_OUTPUT=off`](/guide/concepts/contact-sheet#overriding-the-choice-bsi-output). The lines for each app are ordinary information.
- **A dry run** has the same lines at the end of its report, below `Summary:`.
- **On a colour terminal**, the [contact sheet](/guide/concepts/contact-sheet) and the [live view](/guide/concepts/live-view) show them in yellow, below the counts. The live view leaves out the lines for each app.
- **Only apps that could be opened are counted.** If one app could not be opened, the line says how many were checked. The sheet may be in the app that is missing.
- **The run is not stopped**, and its exit code does not change. A program can read the same values in the [JSON report](/guide/advanced/json-run-report#what-the-report-contains), in the field `unmatchedSheetSelectors`.

### What to do

Look at the value in the line:

- **A title** must be written exactly as in Qlik Sense, with the same capital letters and spaces. The sheet may also have been renamed.
- **A title from an environment variable** is always one title. `BSI_QSEOW_CST_BLUR_SHEET_TITLE=Margins,Budget` looks for a sheet called `Margins,Budget`. To name several sheets, use the option on the command line: `--blur-sheet-title "Margins" "Budget"`.
- **A number** is the sheet's place in the app, where 1 is the first sheet. The apps may have fewer sheets than you think.

If the value was meant for blurring, the sheet now has a readable thumbnail. Correct the value and run again, and the sheet gets a blurred one.

To find such a mistake before anything is changed, do a [dry run](/guide/concepts/dry-run) first.

A sheet status that does not exist is refused before the run starts. A sheet tag that does not exist [stops the run](#a-blur-tag-must-exist).

## Related

- Sheet exclusion: See [Sheet Exclusion](/guide/concepts/sheet-exclusion) for analogous exclude filters and status nuances.
- How it works: See [How it works](/guide/concepts/how-it-works) for an overview of screenshotting and when blurred images get applied.
