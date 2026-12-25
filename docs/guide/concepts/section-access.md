# Section Access

Butler Sheet Icons opens each sheet as one user, takes a picture of it, and makes that picture the sheet's thumbnail. Everybody who opens the app sees the same picture.

In an app that uses **section access**, each user may only see their own part of the data. A thumbnail doesn't follow those rules. It shows what the one user saw, so it can show figures to people who aren't allowed to see them on the sheet itself.

Qlik Sense's own snapshots work the same way: a snapshot shows the data of [the user who took it](https://help.qlik.com/en-US/sense/May2026/Subsystems/Hub/Content/Sense_Hub/Scripting/Security/manage-security-with-section-access.htm).

So in such an app, **the account that makes the thumbnails decides what everybody gets to see in them.** This holds for `create-sheet-thumbnails` on both client-managed Qlik Sense (QSEoW) and Qlik Sense Cloud, in all versions of Butler Sheet Icons.

## Whose data the thumbnails show {#whose-data}

They show what the user in the browser sees:

| Platform and sign-in | The thumbnails show the data of |
| --- | --- |
| Client-managed, with a login page or [`--login-method session`](/guide/configuration/qseow#login-method-session) | The user given by `--logonuserdir` and `--logonuserid` |
| Client-managed, with [`--skip-login`](/guide/configuration/qseow#skip-login) | The account that the virtual proxy signs the browser in as, usually the Windows account that runs Butler Sheet Icons. The log names it |
| Qlik Sense Cloud, with a login page | The user given by `--logonuserid` |
| Qlik Sense Cloud, with [`--skip-login`](/guide/configuration/qlik-sense-cloud#sso-environments) | The user who is already signed in to Qlik Sense Cloud in the browser |

The API user (`--apiuserdir` and `--apiuserid`) and the owner of the API key (`--apikey`) make no difference to the pictures. Butler Sheet Icons uses them to read and change the app.

## Which of your apps use section access {#which-apps}

::: warning Requires BSI 6.1.0 or later
Earlier versions don't tell you. Look for a `Section Access` part in each app's load script, also in the files that the script includes.
:::

`create-sheet-thumbnails` tells you. The log says it when the app is opened:

```text
app 1/2  4d1b26e6-8e0e-47c5-8b9e-4d2a8a2c0e3f
  "Sales" -- 3 sheet(s), published, uses section access
```

The summary at the end names these apps, and the account whose data their thumbnails show:

```text
note          1 app(s) with section access got thumbnails made with the data access of ACME\joe, seen by everybody who opens the app: "Sales"
```

This is information, not an error. The app gets its thumbnails like any other app, and the exit code stays the same.

**To know before any thumbnails are made, do a [dry run](/guide/concepts/dry-run).** It names the same apps and changes nothing.

Butler Sheet Icons asks Qlik Sense, and the answer is about the data that is in the app now. A `Section Access` part in the load script doesn't count if it didn't run at the last reload, for example because a variable switches it off.

Sometimes Qlik Sense doesn't say: old versions can't, and the question can fail. The log then says `section access not known`, and the summary says that the app `may use section access`. Look for a `Section Access` part in the app's load script yourself, also in the files that the script includes.

In the [JSON run report](/guide/advanced/json-run-report#what-the-report-contains), each app has the field `sectionAccess`. It is `true`, `false`, or `null` when it isn't known.

## What to do about it {#what-to-do}

For each app that uses section access, choose one of these:

- **Use an account that sees only what everybody may see.** Ask the app's developer to give the account a row of its own in the section access table. Fields that are hidden from some users (`OMIT`) must be hidden from this account too. The value in the row has to exist in the data: when it matches nothing, Qlik Sense doesn't open the app for an account with `USER` access.
- **Exclude the sheets with restricted data**, with `--exclude-sheet-tag`, `--exclude-sheet-title`, `--exclude-sheet-number` or `--exclude-sheet-status`. See [Sheet Exclusion](/guide/concepts/sheet-exclusion).
- **Leave out the whole app** when all its sheets have restricted data.

A run signs in as the same user for all its apps. If only some of your apps need a special account, give them a run of their own. With [`--login-method session`](/guide/configuration/qseow#login-method-session), the account needs no password:

::: code-group

```powershell [PowerShell]
.\butler-sheet-icons.exe qseow create-sheet-thumbnails `
  --host sense.example.com `
  --appid 4d1b26e6-8e0e-47c5-8b9e-4d2a8a2c0e3f `
  --apiuserdir INTERNAL `
  --apiuserid sa_api `
  --login-method session `
  --logonuserdir ACME `
  --logonuserid svc_open_data `
  --contentlibrary "Sales thumbnails"
```

```bash [Bash]
./butler-sheet-icons qseow create-sheet-thumbnails \
  --host sense.example.com \
  --appid 4d1b26e6-8e0e-47c5-8b9e-4d2a8a2c0e3f \
  --apiuserdir INTERNAL \
  --apiuserid sa_api \
  --login-method session \
  --logonuserdir ACME \
  --logonuserid svc_open_data \
  --contentlibrary "Sales thumbnails"
```

:::

The example also uses a content library of its own. [Who can open the pictures](#content-library) says why.

## Section access has to let in two accounts {#two-accounts}

Butler Sheet Icons opens the app as two accounts, and Qlik Sense refuses to open it for an account that isn't in the section access table:

- **The user in the browser**, see [Whose data the thumbnails show](#whose-data).
- **The API user** on client-managed Qlik Sense, for example `INTERNAL\sa_api`, or **the owner of the API key** on Qlik Sense Cloud. This account may see all data, because what it sees never ends up in a thumbnail.

When one of them is refused, the run reports the app as failed and goes on with the next one. The log then usually says `Access denied` or `Access is denied`. See [`Qlik Sense showed an error message instead of the app`](/guide/troubleshooting#sense-error-message).

## Thumbnails from earlier runs {#earlier-runs}

A new account or a new exclusion doesn't clean up after earlier runs:

- An excluded sheet keeps the thumbnail it has.
- On client-managed Qlik Sense, the picture of a sheet that is no longer captured stays in the content library.
- On Qlik Sense Cloud, the pictures that a run replaces [stay in the app until the next run](/guide/configuration/qlik-sense-cloud#how-thumbnails-are-replaced).

To start over with an app:

1. **Remove its thumbnails** with `butler-sheet-icons qseow remove-sheet-icons` or `butler-sheet-icons qscloud remove-sheet-icons`. This clears every sheet in the app. On Qlik Sense Cloud it also deletes the pictures.
2. **On client-managed Qlik Sense, delete the pictures as well.** In the QMC, open **Content libraries**, edit the library, and choose **Contents** under **Associated items**. Select the app's pictures and click **Delete**. Their names start with `thumbnail-`, followed by the app's id.
3. **Make new thumbnails**, with the right account or with the sheets excluded.

## Who can open the pictures {#content-library}

On client-managed Qlik Sense, the pictures are files in a content library, the one that you name with `--contentlibrary`. A content library has security rules of its own, and they have nothing to do with the app's. **Everybody who may read the library may open all the pictures in it, also those from apps that they can't open.**

So let only the people who may open the apps read the library. If those aren't the same people for all your apps, use a separate library for the apps with restricted data, as in the example above. Don't use Qlik Sense's own library, called `Default`, for them: normally, every user can read it.

On Qlik Sense Cloud, the pictures are stored in the app itself.

On both platforms, the computer that runs Butler Sheet Icons keeps the pictures too, in the folder given by `--imagedir`.

## Related

- [Sheet Exclusion](/guide/concepts/sheet-exclusion): which sheets a run leaves alone
- [Dry Runs](/guide/concepts/dry-run): see what a run would do before it changes anything
- [QSEoW Configuration](/guide/configuration/qseow) and [Qlik Sense Cloud Configuration](/guide/configuration/qlik-sense-cloud): accounts and sign-in
