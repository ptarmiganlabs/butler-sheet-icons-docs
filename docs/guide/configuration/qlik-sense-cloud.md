# Qlik Sense Cloud Configuration

To use Butler Sheet Icons with Qlik Sense Cloud, you'll need to set up API authentication and understand the cloud-specific features.

## Prerequisites

Before configuring Butler Sheet Icons for QS Cloud, ensure you have:

- Access to a Qlik Sense Cloud tenant
- Permissions to create API keys in your tenant
- User credentials for logging into the web interface
- App IDs or collection IDs for the apps you want to update

## API Key Setup

Butler Sheet Icons uses API keys to access QS Cloud APIs for app information and image uploads.

### Creating an API Key

1. **Navigate to API Keys**:

   - Log into your Qlik Sense Cloud tenant
   - Go to your profile menu → Settings. You should now be looking at your personal profile page
   - Select "API Keys" from the sidebar

2. **Generate New Key**:

   - Click "Generate new API key"
   - Provide a descriptive name (e.g., "Butler Sheet Icons")
   - Set appropriate expiration timeframe
   - Copy the generated key immediately (you won't see it again!)

3. **Verify Permissions**:
   - Ensure your user account has access to the apps you want to update
   - For published apps, you can only update private sheet icons

::: danger API Key Security
Store your API key securely using environment variables or secure secret management tools. Never commit API keys to source code.
:::

### Using the API Key

You can provide the API key in several ways:

**Command Line**:

```bash
butler-sheet-icons qscloud create-sheet-icons --apikey your-api-key-here
```

**Environment Variable** (recommended):

```bash
export BSI_QSCLOUD_CST_APIKEY="your-api-key-here"
butler-sheet-icons qscloud create-sheet-icons
```

## Login Credentials

Butler Sheet Icons needs web login credentials to access the Qlik Sense Cloud interface for taking screenshots. The thumbnails show the data of the user who signs in, to everybody who opens the app. That matters in apps that use [section access](/guide/concepts/section-access).

### Username/Password Method

For standard Qlik Sense Cloud accounts:

```bash
butler-sheet-icons qscloud create-sheet-icons \
  --logonuserid your-email@company.com \
  --logonpwd your-password
```

When Butler Sheet Icons connects to your QS Cloud tenant, you'll see a login page like this:

![QS Cloud Login Page](/images/qscloud-login.png "Qlik Sense Cloud login page")

### SSO Environments

If your organization uses Single Sign-On (SSO), you may need to use the `--skip-login` option:

```bash
butler-sheet-icons qscloud create-sheet-icons \
  --skip-login
```

`--skip-login` relies on the browser profile Butler Sheet Icons uses already being signed in to Qlik Sense Cloud. If it is not — most often because the session has expired — the run stops at the first app rather than capturing the login page; see [If you use `--skip-login` on Qlik Sense Cloud](/guide/troubleshooting#skip-login-not-signed-in).

::: warning SSO Compatibility
The `--skip-login` option is experimental and may not work with all SSO configurations. Test thoroughly in your environment.
:::

::: tip Changed in BSI 5.3.0
- **`--logonuserid` and `--logonpwd` are no longer needed with `--skip-login`.** They used to be required even though they were never used. From 6.0.0 they [must not be given](#skip-login-refuses-logon-credentials). Without `--skip-login`, both are still required.
- **`BSI_QSCLOUD_CST_SKIP_LOGIN=false` now turns skip-login off.** Until 5.2.x, setting the variable to *any* value — `false` included — turned it on. Its value is now read: `true`, `1`, `yes` or `on` mean on; `false`, `0`, `no`, `off` or empty mean off; anything else stops the run with a message listing the accepted values. A job that has `=false` and still worked has been skipping login without meaning to, and now signs in with the credentials it is given. `--skip-login false` on the command line works the same way.
:::

#### Logon credentials are refused alongside `--skip-login` {#skip-login-refuses-logon-credentials}

::: warning Changed in BSI 6.0.0
From 5.3.0 until 6.0.0, a user id or password given alongside `--skip-login` was ignored with a warning. From 6.0.0 the run stops instead, with exit code `1`.
:::

With `--skip-login`, nothing is typed into a login page, so a user id or password is never used. One that is still set often means that you expect the run to sign in as that user, while it really works as whoever the browser profile is signed in as.

Butler Sheet Icons therefore stops before it connects to the tenant, in a [dry run](/guide/concepts/dry-run) too. The log names the options and environment variables that are set, never their values:

```text
error: CLOUD CREATE THUMBNAILS 2: CLOUD: --skip-login is set, so nothing is typed into a login page, but --logonuserid (BSI_QSCLOUD_CST_LOGON_USER_ID), --logonpwd (BSI_QSCLOUD_CST_LOGON_PWD) are set as well. Remove them - from the command line, the environment and any .env file - or drop --skip-login.
```

Look for the credentials in all the places they can come from:

- the command line: `--logonuserid` and `--logonpwd`;
- the environment variables `BSI_QSCLOUD_CST_LOGON_USER_ID` and `BSI_QSCLOUD_CST_LOGON_PWD`, set in the scheduler, the shell or the Docker container;
- a `.env` file in the folder the run starts from. One written for an earlier job that signed in with a password is easy to overlook.

A variable set to nothing, such as a `BSI_QSCLOUD_CST_LOGON_PWD=` line in a `.env` file, counts as not set.

In [interactive mode](/guide/interactive-mode), the wizard tells you at its `--skip-login` question if a credential is already set, instead of letting the run stop on it later.

## Tenant Configuration

### Tenant URL Format

`--tenanturl` takes the host name of your tenant. From BSI 5.1.0 you can also paste the address with the scheme in front — both of these mean the same thing:

```bash
# Host name
--tenanturl mytenant.eu.qlikcloud.com

# Address with the scheme in front (5.1.0 and later)
--tenanturl https://mytenant.eu.qlikcloud.com
```

Butler Sheet Icons reads the value as a URL and keeps only the host name from it, so a leading `https://`, a trailing slash, and upper-case letters are all handled for you. The same applies wherever the value is supplied: on the command line, in `BSI_QSCLOUD_*_TENANTURL`, in a `.env` file, and in the [interactive wizard](/guide/interactive-mode).

::: warning Requires BSI 5.1.0 or later
In earlier versions `--tenanturl https://mytenant.eu.qlikcloud.com` was accepted by the startup connection test and then failed on the first app with `error: CLOUD APP: getaddrinfo ENOTFOUND https`. Only the bare host worked. See [that symptom in Troubleshooting](/guide/troubleshooting#tenant-url-or-host-carries-a-scheme).
:::

**A complete page address is not a tenant URL.** The address in your browser while you are *looking at an app* carries a path — `.../sense/app/<id>` — and that path is not part of the host, so it is refused at startup rather than quietly dropped:

```text
error: option '--tenanturl <url>' argument 'https://mytenant.eu.qlikcloud.com/sense/app/x' is invalid. Enter the host on its own, for example "tenant.eu.qlikcloud.com" - a path is not part of it.
```

Give the host on its own; name the app with [`--appid`](/reference/qscloud) instead.

## App Selection Methods

::: tip Using Environment Variables to provide default values
The examples below assume environment variables have been set for all required parameters.
:::

### Single App Update

Update a specific app using its ID:

```bash
butler-sheet-icons qscloud create-sheet-icons \
  --appid 12345678-1234-1234-1234-123456789012
```

### Collection-Based Updates

Update all apps in a collection:

```bash
butler-sheet-icons qscloud create-sheet-icons \
  --collectionid your-collection-id
```

To find collection IDs in a specific tenant, use:

```bash
butler-sheet-icons qscloud list-collections \
  --tenanturl your-tenant \
  --apikey your-api-key
```

## Complete Configuration Example

Here's a complete configuration example using environment variables:

### Environment Variables

```bash
export BSI_QSCLOUD_CST_TENANTURL="mytenant.eu.qlikcloud.com"
export BSI_QSCLOUD_CST_APIKEY="eyJhbGciOiJFUzM4NCIsImtpZCI6..."
export BSI_QSCLOUD_CST_LOGON_USER_ID="user@company.com"
export BSI_QSCLOUD_CST_LOGON_PWD="your-password"

# Optional
export BSI_QSCLOUD_CST_APP_ID="12345678-1234-1234-1234-123456789012"
export BSI_QSCLOUD_CST_COLLECTION_ID="collection-uuid"
```

### Command Execution

```bash
# With environment variables set, minimal command needed
butler-sheet-icons qscloud create-sheet-icons

# Or with specific options that will override their environment variable counterparts
butler-sheet-icons qscloud create-sheet-icons \
  --pagewait 7 \
  --includesheetpart 2 \
  --exclude-sheet-status published \
  --headless true
```

## Advanced Options

### Image Settings

```bash
# Custom image directory
--imagedir ./my-screenshots

# Include sheet titles in thumbnails
--includesheetpart 2

# Full screen capture
--includesheetpart 4
```

[The image directory](/guide/concepts/image-directory) says what is saved there, and that it is not cleaned up.

### Sheet Filtering

```bash
# Exclude specific sheets
--exclude-sheet-number 1 2
--exclude-sheet-title "Welcome" "Help"
--exclude-sheet-status published public

# Blur sensitive sheets
--blur-sheet-number 3 5
--blur-sheet-title "Financial Data"
--blur-factor 8
```

:::: tip Status-based exclusion in QS Cloud
In published apps, only private sheets can be updated by BSI. To avoid permission errors when processing published apps, exclude public and published sheets:

::: code-group

```bash [Bash]
butler-sheet-icons qscloud create-sheet-icons \
  --exclude-sheet-status public published
```

```powershell [PowerShell]
butler-sheet-icons qscloud create-sheet-icons `
  --exclude-sheet-status public published
```

:::
::::

### Browser Configuration

```bash
# Browser selection (chrome is the only accepted value)
--browser chrome

# Show browser (for debugging)
--headless false

# Longer page wait times
--pagewait 10
```

## How thumbnails are replaced {#how-thumbnails-are-replaced}

::: warning Requires BSI 6.1.0 or later
Earlier versions deleted the images of earlier runs before they captured new ones. That could leave sheets with broken thumbnails; see [Repairing broken thumbnails](#repairing-broken-thumbnails).
:::

Every sheet has a thumbnail throughout a run, also if the run fails or is stopped. For each app, `qscloud create-sheet-thumbnails` works in this order:

1. It captures the sheets. This takes nearly all of the time, and nothing in the app changes while it goes on.
2. It deletes old thumbnail images that no sheet uses. Images that Butler Sheet Icons did not make are left alone.
3. It uploads the new images, next to the ones the sheets are using.
4. It points the sheets at the new images and saves the app.

The image a sheet was using until then stays in the app, and the next run deletes it. There is one exception: if the sheet is [blurred](/guide/concepts/sheet-blurring) now and was using a readable image, that image is deleted at the end of the same run.

A run that fails or is stopped in steps 1 to 3 leaves every sheet with the thumbnail it had. If that happens in step 4, some sheets can have their new thumbnail while the others still have the old one. In both cases, run the command again. There is nothing to clean up first.

A sheet that the run skips, or cannot capture, keeps the thumbnail it had.

### New file names in the media library

Qlik Sense Cloud does not let a new image replace one that has the same name. If the usual name is taken, the new image gets a number at the end, such as `thumbnail-3-2.png` instead of `thumbnail-3.png`. The run after that can use the usual name again, so a sheet's image alternates between the two.

The files in the image directory on your computer keep their usual names.

If you have used one of these images somewhere else in the app, for example in an image object, it still shows a picture of the same sheet. The picture can be one run older than the sheet's own thumbnail. If the sheet is blurred now but was not before, the readable image is deleted, and the place where you used it is left without a picture.

Because the previous images stay until the next run, the media library holds more thumbnail images than there are sheets. The number does not grow from run to run.

### A pause in the log {#a-pause-in-the-log}

Qlik Sense Cloud limits how many uploads and deletions it accepts: 100 per minute and user, as of December 2026. An app with more than about 50 sheets can reach that limit, or about 30 in the first run after upgrading from an earlier version, which has more old images to delete. Butler Sheet Icons then waits for as long as Qlik Sense Cloud asks it to, and goes on:

```
info: Qlik Sense Cloud limits how many requests it takes per minute. Waiting 13 seconds before going on.
```

You do not need to do anything. Versions before 6.1.0 did not wait, so the thumbnails of a large app could fail to upload.

### Warnings about old images {#warnings-about-old-images}

If Butler Sheet Icons cannot delete old images, it logs a warning and goes on. The sheets still get their new thumbnails, and the exit code is not affected.

Two of the warnings are about images that do no harm:

```
warn: CLOUD APP: Could not delete 2 of 14 old thumbnail images in app <app id>. They do no harm there, and the next run tries again. Request failed with status code 403
```

```
warn: CLOUD APP: Could not see which thumbnail images the sheets in app <app id> use, so no old ones are deleted. The next run tries again. <reason>
```

One such warning needs no action. If you see it in every run, old images collect in the app. The reason is at the end of the line. For status code 403, check that the owner of the API key may edit the app.

The third warning needs your attention, because it is about sheets that you [blur](/guide/concepts/sheet-blurring):

```
warn: CLOUD APP: App <app id> still has old thumbnail images on which blurred sheets can be read: thumbnail-3.png. Run again, or delete them from the app's media library in Qlik Cloud. <reason>
```

The blurred sheets have their new thumbnails, but a readable image from an earlier run could not be deleted. The next run tries again. If the warning comes back, look at the reason at the end of the line, as above.

### Private copies of a sheet

Butler Sheet Icons sees only the sheets that the owner of the API key can see. If somebody else has made a private copy of a sheet, the copy uses the same thumbnail image as the original. It still has a thumbnail after each run, but that thumbnail can be one run older than the original's.

The exception is a run that fails or is stopped in the short time between steps 2 and 3. Such a copy can then be without a thumbnail until the next run.

If you blur a sheet that was not blurred before, a private copy of it that somebody else has made loses its thumbnail. Otherwise the copy would keep a readable picture of the sheet in the app.

### When icons are removed {#when-icons-are-removed}

`qscloud remove-sheet-icons` first removes the icon from each sheet and then deletes the thumbnail images. It deletes the images only if no sheet has an icon left. If an icon could not be removed, that sheet may still be using one of the images, so they are all kept:

```
info:   kept the thumbnail media files in the app media library, as 1 sheet(s) may still use them
```

Fix the problem that the log describes and run the command again. It removes the remaining icons and then deletes the images. Versions before 6.1.0 deleted the images anyway, which left such a sheet with a broken icon.

### Repairing broken thumbnails {#repairing-broken-thumbnails}

Before 6.1.0, a sheet could be left with a broken thumbnail when a run failed or was stopped, and when the sheet was excluded, skipped or could not be captured.

To repair it, run `qscloud create-sheet-thumbnails` for the app. If you normally exclude the sheet, include it once. If you would rather have no icon on it, `qscloud remove-sheet-icons` removes the icons from all sheets in the app.

## Troubleshooting

### Common Issues

**Login Failures**:

- Verify credentials are correct
- Check if MFA is required (not currently supported)
- Try `--skip-login` for SSO environments

**API Key Issues**:

- Ensure key hasn't expired
- Verify key has necessary permissions
- Check tenant URL is correct

**Permission Errors**:

- Use appropriate `--exclude-sheet-status` options
- Verify your user has access to target apps
- Check app publication status

**The general troubleshooting approach**:

- Use `--headless false` to see the embedded browser that is used for login and app access.
- Seeing what is shown in the browser usually helps in understanding what is causing the issue.

### Debug Mode

Enable verbose logging for troubleshooting:

```bash
butler-sheet-icons qscloud create-sheet-icons \
  --loglevel debug \
  --headless false
```

## Next Steps

- [Learn about sheet exclusion and blurring](/guide/concepts/sheet-exclusion)
- [See practical examples](/examples/qscloud)
- [Explore advanced CI/CD integration](/guide/advanced/ci-cd)
