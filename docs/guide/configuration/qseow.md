# QSEoW Configuration

Configuring Butler Sheet Icons for Qlik Sense Enterprise on Windows (QSEoW) requires certificate-based authentication and understanding of the on-premises environment specifics.

## Prerequisites

Before configuring Butler Sheet Icons for QSEoW:

- Access to the Qlik Management Console (QMC)
- Permissions to export certificates from QMC
- API user account with appropriate permissions
- Web UI login credentials
- QSEoW server details (hostname, ports)

## Certificate Setup

QSEoW uses certificate-based authentication for API access. You must export certificates from the QMC.

### Exporting Certificates

1. **Open QMC**: Navigate to your QSEoW server's QMC
2. **Go to Certificates**: Navigate to "Certificates" section
3. **Export Certificate**: Follow instructions on [Qlik help site](https://help.qlik.com/en-US/sense-admin/November2024/Subsystems/DeployAdministerQSE/Content/Sense_DeployAdminister/QSEoW/Administer_QSEoW/Managing_QSEoW/export-certificates.htm)
4. **Extract Files**: You need these files:
   - `client.pem` - Public certificate
   - `client_key.pem` - Private key

### Certificate Placement

Place certificates in the default location:

```text
your-working-directory/
├── butler-sheet-icons.exe
└── cert/
    ├── client.pem
    └── client_key.pem
```

Or specify custom paths:

```bash
butler-sheet-icons qseow create-sheet-thumbnails \
  --certfile /path/to/client.pem \
  --certkeyfile /path/to/client_key.pem
```

::: danger Certificate Security
Keep certificates secure and never commit them to source control. Use appropriate file permissions to restrict access.
:::

## Authentication Configuration

### API Authentication

Use by BSI when accessing the QSEoW APIs.
These can actually be anything as certificates will be used for the actual authentication, but it is recommended to use one of the standard Sense internal accounts, for example `Internal\sa_api`.

```bash
--apiuserdir Internal        # User directory to use when connecting to Sense APIs (usually 'Internal')
--apiuserid sa_api           # User ID to use when connecting to Sense APIs
```

### Web UI Authentication

Used by BSI when logging in via QSEoW's web interface:

```bash
--logonuserdir MYCOMPANYDIR     # User directory for web login. Often the same as the Active Directory (AD) domain.
--logonuserid your-username # Your web login username
--logonpwd your-password    # Your web login password
```

All three are required with the default login form. There are two ways to sign the browser in without a password:

- [`--skip-login`](#skip-login): the virtual proxy signs the browser in by itself, usually with Windows authentication. All three must then be left out.
- [`--login-method session`](#login-method-session) (BSI 5.6.0 or later): Butler Sheet Icons makes a Qlik Sense session for `--logonuserdir` and `--logonuserid` with the client certificate. `--logonpwd` must then be left out.

When Butler Sheet Icons connects to QSEoW using form-based authentication, you'll see a login page like this (if `--headless false`):

![QSEoW Login Page](/images/qseow-login.png "QSEoW form-based login page")

## Virtual Proxy Configuration

### Form-Based Authentication

When running Butler Sheet Icons on Windows, either form-based authentication must be used, or the virtual proxy must be allowed to sign the browser in with Windows authentication using [`--skip-login`](#skip-login). Otherwise the browser defaults to Windows authentication while Butler Sheet Icons waits for a login page that never appears.
Adding the following option will tell BSI to use a virtual proxy called "form", which must exist in Sense and be configured as such.

```bash
--prefix form              # Use virtual proxy with form authentication
```

When using Butler Sheet Icons on operating systems other than Windows (that do not default to Windows authentication), you can leave out the `--prefix form` option.

### Setting Up Form Virtual Proxy

If you don't have a form-based virtual proxy:

1. **Create Virtual Proxy** in QMC:

   - Prefix: `form`
   - Description: `Form-based authentication for tools`
   - Session cookie header name: `X-Qlik-Session-form`

2. **Authentication Configuration**:

   - Authentication method: `Ticket`
   - Windows authentication pattern: `Form`
   - Anonymous access mode: `No anonymous user`

3. **Advanced Settings**:
   - Websocket cross origin whitelist: `*` (for development)
   - Additional response headers: (none needed)

Here's how the virtual proxy configuration should look:

![Virtual Proxy Configuration Part 1](/images/virtual-proxy-1.png "Virtual proxy identification settings")

![Virtual Proxy Configuration Part 2](/images/virtual-proxy-2.png "Virtual proxy authentication settings")

## Windows Authentication: `--skip-login` {#skip-login}

::: warning Requires BSI 5.3.0 or later
Earlier versions always expect the Qlik Sense login page. On a virtual proxy that signs Windows users in they stop with `No element found for selector: #username-input` or with `ERR_INVALID_AUTH_CREDENTIALS`.
:::

Some Qlik Sense environments never show a login page. Open the hub, the QMC or an app in a browser on a domain-joined Windows machine — a Sense node you reached over Remote Desktop, for example — and you go straight in, signed in with **Windows authentication** as the account you are logged in with.

`--skip-login` lets Butler Sheet Icons work through such a virtual proxy. It types nothing into a login page; the virtual proxy signs the browser in by itself. Leave out `--logonuserdir`, `--logonuserid` and `--logonpwd`:

::: code-group

```powershell [PowerShell]
.\butler-sheet-icons.exe qseow create-sheet-thumbnails `
  --host sense.example.com `
  --apiuserdir INTERNAL `
  --apiuserid sa_api `
  --skip-login `
  --appid ded8d27d-...
```

```bash [Bash]
./butler-sheet-icons qseow create-sheet-thumbnails \
  --host sense.example.com \
  --apiuserdir INTERNAL \
  --apiuserid sa_api \
  --skip-login \
  --appid ded8d27d-...
```

:::

Or set `BSI_QSEOW_CST_SKIP_LOGIN=true`. The value is read: `true`, `1`, `yes` or `on` turn it on, `false`, `0`, `no`, `off` or an empty value turn it off, and anything else stops the run with a message listing the accepted values.

The certificates and the API user are still used to talk to Qlik Sense's services. `--skip-login` only changes how the **browser** signs in.

### Which account the thumbnails are rendered as

Qlik Sense signs the browser in as **the Windows account that runs Butler Sheet Icons**:

| How Butler Sheet Icons is started | Account the browser signs in as                       |
| --------------------------------- | ----------------------------------------------------- |
| From a command prompt you opened  | Your own Windows account                              |
| From a Windows scheduled task     | The account the task is set to run as, not its author |
| From a Windows service            | The service's account                                 |

A thumbnail is a picture of the sheet as that user sees it, so if an app uses [section access](/guide/concepts/section-access), or if the account cannot open an app at all, that changes what the thumbnails show. Choose the account as deliberately as you would choose the user for `--logonuserid`.

The log names the account Qlik Sense actually signed in, once per app:

```text
info: Login skipped (--skip-login or --login-method skip): the virtual proxy signed the browser in as ACME\svc-bsi
```

If Qlik Sense does not say, the line ends after `signed the browser in`, and the run carries on.

### What the virtual proxy needs

Use `--skip-login` when all of these are true:

- Butler Sheet Icons runs **on Windows**.
- The virtual proxy it connects to (the default one, or the one named with `--prefix`) signs Windows users in with Windows authentication. Its **Windows authentication pattern** must match the browser — the default, `Windows`, does. See [The run fails on Windows but works from macOS](/guide/troubleshooting#windows-invalid-auth-credentials) for how the pattern decides.
- The Windows account running Butler Sheet Icons is one Qlik Sense accepts, and it can open the apps you are updating.

A quick check: sign in to that machine as that account, open the app's address in a browser, and see whether you get the app or a login page.

No browser setting needs changing. A browser normally offers your Windows account only to servers in the local intranet zone, and a host name containing a dot, such as `sense.example.com`, is not in it by default. With `--skip-login`, Butler Sheet Icons allows its own browser to offer the account to the server named by `--host`, and to no other server. Two things follow:

- **Give `--host` as the name the virtual proxy uses**, normally the one on the server's certificate. If the proxy moves the browser on to a different name, the browser has no permission to offer the account there. `--host` must be a single host name or IP address; a value containing a comma or `*` is refused, because either would widen the permission.
- **Other servers a sheet loads content from are not offered the account.** An image or extension asset on another intranet server that also uses Windows authentication appears in the thumbnail as an anonymous visitor would see it. That is deliberate: the alternative is offering the account to every server a sheet references.

### Logon credentials are refused alongside it

With `--skip-login` a logon user and password would never be used. A leftover one usually means a different identity was expected than the one the browser will sign in as, so the run stops before connecting to anything:

```text
error: QSEOW CREATE THUMBNAILS 2: QSEOW: --login-method skip is set, so nothing is typed into a login page, but --logonpwd (BSI_QSEOW_CST_LOGON_PWD) is set as well. Remove it - from the command line, the environment and any .env file - or drop --login-method skip.
```

The message names the sign-in option you gave: `--skip-login`, `--login-method skip`, or both. It names the environment variable of the leftover credential as well: a shared `.env` file that still holds `BSI_QSEOW_CST_LOGON_PWD` is the likeliest place for a leftover password.

In [interactive mode](/guide/interactive-mode), the wizard asks *"Does the virtual proxy sign the browser in by itself, with no login page?"* after the API user. Answer yes and it does not ask for logon credentials — and if some are already set, it says so at that question instead of letting the run stop on them later.

If a `--skip-login` run stops with an error, see [`--skip-login` stops the run](/guide/troubleshooting#qseow-skip-login-errors).

From BSI 5.6.0, `--skip-login` is the same as [`--login-method skip`](#login-method-session).

## Signing in without a password: `--login-method session` {#login-method-session}

::: warning Requires BSI 5.6.0 or later
Earlier versions do not have `--login-method`, and stop with `error: unknown option '--login-method'`.
:::

The two ways above each have a catch. The [login form](#web-ui-authentication) needs a password in the environment of every scheduled run. [`--skip-login`](#skip-login) needs no password, but it only works when the Windows account running Butler Sheet Icons may open the apps, and a service account often may not.

`--login-method session` needs no password at all. Butler Sheet Icons asks the **Qlik Sense Proxy Service (QPS)** to create a session for the logon user. It uses the client certificate it already uses for the repository service (port 4242) and the engine (4747). It then gives the browser that session's cookie before it opens anything. When it has finished with an app, it ends that session again, and only that one.

| `--login-method` | What is typed into Qlik Sense | Needs |
| --- | --- | --- |
| `form` (the default) | A user and a password | `--logonuserdir`, `--logonuserid`, `--logonpwd` |
| `skip` | Nothing | A virtual proxy that signs the browser in by itself. The same as [`--skip-login`](#skip-login) |
| `session` | Nothing | `--logonuserdir`, `--logonuserid`, and the proxy service API reachable on port 4243 |

Give the logon user, and leave the password out:

::: code-group

```powershell [PowerShell]
.\butler-sheet-icons.exe qseow create-sheet-thumbnails `
  --host sense.example.com `
  --apiuserdir INTERNAL `
  --apiuserid sa_api `
  --login-method session `
  --logonuserdir ACME `
  --logonuserid svc_thumbnails `
  --appid ded8d27d-...
```

```bash [Bash]
./butler-sheet-icons qseow create-sheet-thumbnails \
  --host sense.example.com \
  --apiuserdir INTERNAL \
  --apiuserid sa_api \
  --login-method session \
  --logonuserdir ACME \
  --logonuserid svc_thumbnails \
  --appid ded8d27d-...
```

:::

Or, for a scheduled run, in the environment:

```text
BSI_QSEOW_CST_LOGIN_METHOD=session
BSI_QSEOW_CST_LOGON_USER_DIR=ACME
BSI_QSEOW_CST_LOGON_USER_ID=svc_thumbnails
```

The thumbnails show what the logon user sees, as with the login form, so [section access](/guide/concepts/section-access) and sheet visibility follow that user. The certificate files are the ones from [Certificate Setup](#certificate-setup); nothing new is exported.

### What it needs {#login-method-session-needs}

- **Port 4243 on the Qlik Sense server**, reachable from the machine that runs Butler Sheet Icons. That is the proxy service API, the same port Butler Sheet Icons uses to [sign out without ending your other sessions](#signing-out-port). If your proxy API listens on another port, give it with `--qpsport` or `BSI_QSEOW_CST_QPS_PORT`.
- **A logon user with an access pass.** The proxy makes a session for any user, but Qlik Sense lets only a user with an access pass open the hub or an app.
- **A virtual proxy that does not authenticate by header.** That is the default virtual proxy, or the one named with `--prefix`:

  | The virtual proxy's authentication method | With `--login-method session` |
  | --- | --- |
  | Ticket: the default, used for Windows and forms authentication | Works. Checked on Qlik Sense Enterprise November 2026 |
  | JWT | Works. Checked on Qlik Sense Enterprise November 2026 |
  | SAML, OIDC | Not refused, but not tried |
  | Header, with a static or a dynamic user directory | Refused before anything is created on the server. A header virtual proxy wants its header on every request, so a session alone does not get the browser in |

- **The proxy on `--host`.** A session exists only in the proxy service that made it. On a site with several proxy nodes, `--host` must be the node the browser goes through. It normally is, because Butler Sheet Icons uses one host name for everything.

Butler Sheet Icons reads the virtual proxy's settings from the repository service as the API user (`--apiuserdir`, `--apiuserid`). From them it takes the name of the virtual proxy's session cookie and its authentication method. Over plain HTTP (`--secure false`) the proxy expects the cookie name with `-HTTP` added, and Butler Sheet Icons sets it that way.

### Rules for the options {#login-method-session-rules}

All three are checked before the run connects to anything.

**No password.** Giving `--logonpwd`, or leaving `BSI_QSEOW_CST_LOGON_PWD` set in the environment, stops the run:

```text
error: QSEOW CREATE THUMBNAILS 2: QSEOW: --login-method session signs the browser in without a password, but --logonpwd (BSI_QSEOW_CST_LOGON_PWD) is set as well. Remove it - from the command line, the environment and any .env file - or use --login-method form.
```

**The user is required.** Without `--logonuserdir` or `--logonuserid` the run stops and names the one that is missing:

```text
error: QSEOW CREATE THUMBNAILS 2: QSEOW: missing --logonuserid (BSI_QSEOW_CST_LOGON_USER_ID). With --login-method session they name the user the Qlik Sense session is made for.
```

**`--skip-login` and `--login-method` must agree.** `--skip-login` stays, and means the same as `--login-method skip`. Giving it together with `--login-method form` or `session` stops the run:

```text
error: QSEOW CREATE THUMBNAILS 2: QSEOW: --skip-login (BSI_QSEOW_CST_SKIP_LOGIN) and --login-method session (BSI_QSEOW_CST_LOGIN_METHOD) are both set, and they ask for different ways to sign in. --skip-login is the same as --login-method skip. Keep one of them, and remove the other from the command line, the environment and any .env file.
```

In [interactive mode](/guide/interactive-mode), the wizard asks *"How should the browser sign in?"* after the `--skip-login` question, and offers `form` and `session`. Answer `session` and it does not ask for a password.

### Who can sign in as whom {#login-method-session-who}

Whoever holds the client certificate and its key can use this to open Qlik Sense as **any user who has an access pass**, without knowing that user's password.

`--login-method session` does not add that power. The same certificate already gives full access to the repository service; for example, it can make any user the owner of any app, which is what [`--change-app-owner`](#change-app-owner) does. It is worth stating plainly all the same, because with `session` the certificate is the only secret a run needs:

- Keep `client_key.pem` readable only by the account that runs Butler Sheet Icons.
- Do not copy the certificate to machines that do not need it.
- If you would rather a run did not open Qlik Sense as a person, give `--logonuserid` a dedicated account that no person signs in with. Give that account an access pass, and access to just the apps it should update.

### Only the run's own session is ended {#login-method-session-end}

When an app's screenshots are done, or the app fails, or the run is interrupted with Ctrl-C, Butler Sheet Icons ends the session it made, by its id, through the proxy service API. It never uses Qlik Sense's ordinary log out, which would end every session the user has on that virtual proxy. If the logon user is also signed in somewhere else, in your own browser for example, that session stays signed in.

At `--loglevel verbose`:

```text
verbose: QSEOW: Ended this run's Qlik Sense session for ACME\svc_thumbnails through the proxy API at sense.example.com:4243. Other sessions of the same user stay signed in.
```

A session that cannot be ended stays until the virtual proxy's session inactivity timeout, and counts against the user's limit on [parallel sessions](/guide/troubleshooting#too-many-sessions-active-in-parallel) until then. The run says so as a warning:

```text
warn: QSEOW: Could not end this run's Qlik Sense session for ACME\svc_thumbnails through the proxy API at sense.example.com:4243: socket hang up. It stays until Qlik Sense times it out, which counts against the user's parallel-session limit. The user's other sessions were not touched.
```

The same applies to a run that is stopped before it can clean up: a second Ctrl-C, or a container killed with no grace period.

### How to see that it worked {#login-method-session-verify}

The run card shows the method next to the logon user:

```text
logon user   ACME\svc_thumbnails (session)
```

Each app's sign-in logs, at `info`:

```text
info: Signed the browser in as ACME\svc_thumbnails through a Qlik Sense proxy session (--login-method session)
```

If a `--login-method session` run stops with an error, see [`--login-method session` stops the run](/guide/troubleshooting#qseow-session-login-errors).

## Apps owned by someone else: `--change-app-owner` {#change-app-owner}

::: warning Requires BSI 5.4.0 or later
Earlier versions do not have `--change-app-owner`, and stop with `error: unknown option '--change-app-owner'`.
:::

The browser login user often cannot work with an app someone else owns, and the thumbnails for that app then fail. The manual workaround is to make the login user the app's owner in the QMC, run Butler Sheet Icons, and give the app back.

`--change-app-owner` (`BSI_QSEOW_CST_CHANGE_APP_OWNER`) does that for you, app by app: it makes the browser login user each app's owner while the app is processed, then gives the app back to its original owner, also when the app fails. The API user makes the change, so it must be allowed to change the owner of apps and of app objects, as `INTERNAL\sa_api` is on a default installation.

::: danger Read the side effects first
On QSEoW, an app's owner change also moves the previous owner's sheets, bookmarks, master items and load script to the new owner. Butler Sheet Icons gives the login user's own objects back afterwards, but the owner change is still visible to the people working in those apps. See [What else changes when an app's owner changes](/guide/concepts/app-owner-change#side-effects) and [Before you use it on real apps](/guide/concepts/app-owner-change#before-you-use-it).
:::

How it works, what the run reports, and how to recover from a run that was stopped: [Changing app owners while thumbnails are created](/guide/concepts/app-owner-change).

## Signing out at the end of a run {#signing-out}

::: warning Requires BSI 5.6.0 or later
In 5.5.2 and earlier, every run signs the logon user out of **all** their Qlik Sense sessions on the virtual proxy, including the one in your own browser, and `--qpsport` stops the run with `error: unknown option '--qpsport'`.
:::

A thumbnail run signs in to the Qlik Sense web UI as the logon user — `--logonuserid`, or the Windows account with [`--skip-login`](#skip-login) — and signs out again when it has finished with an app. With [`--capture-overview-after`](/guide/concepts/app-overview-screenshots) on, its default, that happens twice per app.

Butler Sheet Icons ends only the session it created itself. If you run it with your own account while you have the hub open, your browser stays signed in.

With [`--login-method session`](#login-method-session), Butler Sheet Icons made the session itself, so it always ends it by its id through the proxy service API, and never falls back to the ordinary log out described below. See [Only the run's own session is ended](#login-method-session-end).

### Why it needs port 4243 {#signing-out-port}

Qlik Sense's own **Log out**, the one in the hub's menu, ends every session the user has on that virtual proxy, not just the one in the browser where it was clicked. To end a single session, Butler Sheet Icons uses the Qlik Sense Proxy Service (QPS) API instead. That API listens on port **4243** and accepts the same client certificate that Butler Sheet Icons already uses for the repository service (4242) and the engine (4747).

On a standard installation there is nothing to configure. If a firewall sits between the machine that runs Butler Sheet Icons and the Qlik Sense server, open port 4243 the same way as 4242 and 4747. To check from that machine:

::: code-group

```powershell [PowerShell]
Test-NetConnection sense.example.com -Port 4243
```

```bash [Bash]
nc -vz sense.example.com 4243
```

:::

If your proxy API listens on another port, give it with [`--qpsport`](/reference/qseow), or the `BSI_QSEOW_CST_QPS_PORT` environment variable:

```bash
butler-sheet-icons qseow create-sheet-thumbnails --qpsport 14243 ...
```

### If the port cannot be reached {#signing-out-fallback}

The run still works, and still signs out, but in the old way, which also ends the logon user's other sessions on that virtual proxy. The first time this happens in a run, the log says so:

```text
info: QSEOW: Could not reach the Qlik Sense proxy API at sense.example.com:4243 to end only this run's session: connect ECONNREFUSED 10.0.0.10:4243
info: QSEOW: Logging out through the Qlik Sense proxy instead, which also signs the logon user out of their other Qlik Sense sessions on this virtual proxy.
info: QSEOW: To keep those sessions signed in, allow this machine to reach port 4243 on the Qlik Sense server, or set --qpsport if the proxy API listens on another port.
```

When a firewall drops the connection rather than refusing it, the first line ends in `No answer from sense.example.com:4243 within 10 s` instead. Either way, the rest of the run's sign-outs go straight to the old way, so a blocked port costs at most one 10-second wait per run, not one per app.

Two other problems fall back the same way, for that one sign-out only. The next sign-out tries the proxy API again:

| The log line starts with | What it means | What to check |
| --- | --- | --- |
| `QSEOW: The Qlik Sense proxy API at sense.example.com:4243 did not end this run's session: HTTP 403` | The proxy API answered, but refused. The line shows the status it answered with. | That the client certificate is the one exported from this Qlik Sense site's QMC |
| `QSEOW: Could not read the client certificate to end only this run's session` | The certificate or its key could not be read | That `--certfile` and `--certkeyfile` name files the account running Butler Sheet Icons can read |

Leaving the session signed in is not an option. A session that is not signed out stays alive until the virtual proxy's session inactivity timeout, and every live session counts against the user's limit on parallel sessions — see [Too many sessions active in parallel](/guide/troubleshooting#too-many-sessions-active-in-parallel).

### When you cannot open the port {#signing-out-workarounds}

- **Use a dedicated account for the logon user.** Give `--logonuserid` an account that no person signs in with. Signing that account out everywhere then affects no one. It is good practice anyway: it also keeps a failed run from using up a person's parallel sessions.
- **Give Butler Sheet Icons its own virtual proxy.** Point `--prefix` at a virtual proxy that people do not use. A sign-out only reaches sessions on the virtual proxy it was made through, so the sessions on the proxy people normally use are left alone. If Butler Sheet Icons runs on Windows and needs a [form-login virtual proxy](#setting-up-form-virtual-proxy) anyway, that proxy can serve both purposes.

### How to see that it worked {#signing-out-verify}

At `--loglevel verbose`, each sign-out that ended only the run's own session logs:

```text
verbose: QSEOW: Ended this run's Qlik Sense session through the proxy API at sense.example.com:4243. Other sessions of the same user stay signed in.
```

Or keep the hub open in your own browser, signed in as the logon user, while the run goes. Your tab is still signed in when the run finishes.

## Server Connection Details

### Basic Connection

```bash
--host qlik-server.company.com    # QSEoW server hostname
--secure true                     # Use HTTPS (recommended)
--port 443                        # HTTPS port (default)
```

`--host` takes the server's host name or IP address. From BSI 5.1.0 you can also paste an address with the scheme in front — `--host https://qlik-server.company.com` is read the same as `--host qlik-server.company.com`. A leading `https://`, a trailing slash and upper-case letters are handled for you.

::: warning Requires BSI 5.1.0 or later
In earlier versions a scheme in `--host` was not stripped and broke the connection to the engine, the repository service and the hub. See [Troubleshooting](/guide/troubleshooting#tenant-url-or-host-carries-a-scheme).
:::

::: tip The scheme names the host — it does not choose the protocol
Pasting `http://` does not turn off TLS. Whether Butler Sheet Icons connects over HTTPS is decided by `--secure`, which defaults to `true`; a server reached over plain HTTP still needs `--secure false`. The scheme in a pasted `--host` is only ever used to find the host name and is then discarded.
:::

Only the host belongs in `--host`. A port, a path or credentials in the pasted value are refused at startup, each pointing at the option that part belongs in — a port at the [port options](#custom-ports) below, a path's virtual proxy prefix at `--prefix`, and a user and password at the logon and API user options:

```text
error: option '--host <host>' argument 'https://qlik-server.company.com:8443' is invalid. A port is not part of the host - the ports have their own options. Enter the host on its own, for example "sense.example.com".
```

### Custom Ports

If using non-standard ports:

```bash
--qrsport 4242                    # QRS (Repository Service) port
--engineport 4747                 # Engine port
--qpsport 4243                    # QPS (Proxy Service) API port, used to end only the run's own session
--port 8443                       # Custom web port
```

### SSL/TLS Configuration {#certificate-check}

`--rejectUnauthorized` decides what happens when Butler Sheet Icons can't verify the certificate of the Qlik Sense server:

```bash
--rejectUnauthorized false       # Connect anyway. This is the default
--rejectUnauthorized true        # Refuse to connect
```

It covers the connections that Butler Sheet Icons makes itself: to the Qlik Sense engine (port 4747), the repository service (port 4242) and the proxy API (port 4243). The browser that opens the sheets is not affected.

::: warning Requires BSI 6.2.0 or later for the repository service
In earlier versions, `--rejectUnauthorized true` does not cover the repository service. That is where Butler Sheet Icons looks up apps and tags, uploads the thumbnails and changes the owner of an app.

If your runs already use `--rejectUnauthorized true` and work, there is nothing to change: the engine and the repository service use the same server certificate.
:::

#### Trust the certificate that Qlik Sense made itself {#trust-qlik-sense-certificate}

A standard installation of Qlik Sense issues its own certificates, and other computers don't know that issuer. With `--rejectUnauthorized true`, the run then stops with a message such as this one:

```
error: QSEOW CONTENT LIBRARY 1: QRS request error:Error: unable to verify the first certificate; if the root CA is installed locally, try running Node.js with --use-system-ca
```

The advice at the end of that message is for people who start Node.js themselves. With Butler Sheet Icons, tell it to trust the issuer instead. When you export the certificates from the QMC in the PEM format, the issuer's certificate is in the file `root.pem`. Point the environment variable `NODE_EXTRA_CA_CERTS` to that file before you start Butler Sheet Icons:

::: code-group

```powershell [PowerShell]
$env:NODE_EXTRA_CA_CERTS = "C:\certs\root.pem"
```

```bash [Bash]
export NODE_EXTRA_CA_CERTS=/certs/root.pem
```

:::

- It has to be a real environment variable. A line in a `.env` file has no effect, because that file is read too late.
- The value of `--host` has to be a name that is in the server's certificate.

## Qlik Sense Release {#qseow-version-specification}

You don't have to tell Butler Sheet Icons which Qlik Sense release your server runs. It asks the server at the start of each run, on the same port and with the same certificate as the rest of the run.

Before you remove `--sense-version` from a script, make sure that it runs BSI 6.3.0 or later. Earlier versions don't ask the server. They assume the newest release they know, so name yours there if it is older.

A release you name with `--sense-version`, or with `BSI_QSEOW_CST_SENSE_VERSION`, is used as it is. See [Version selection](/reference/supported-versions#version-selection) for how the release is found, what it is used for, and when to name one.

Each release is supported for 24 months, the same as Qlik does. A run against an older one still works, but gives a warning from BSI 6.4.0. See [How long a release is supported](/reference/supported-versions#support-window).

::: tip Command alias
You can use either `create-sheet-thumbnails` or `create-sheet-icons` with QSEoW — they are equivalent.
:::

## Content Library Setup

Butler Sheet Icons uploads images to a QSEoW content library. Everybody who may read the library may open all the pictures in it, also those from apps that they can't open. See [Who can open the pictures](/guide/concepts/section-access#content-library).

### Default Library

By default, BSI uses a library called "Butler sheet thumbnails":

```bash
--contentlibrary "Butler sheet thumbnails"
```

### Creating the Content Library

**The content library must exist before running Butler Sheet Icons!**

1. **Open QMC**: Navigate to Content Libraries
2. **Create New**: Click "Create new"
3. **Configure**:
   - Name: `My Custom Library`

### Custom Content Library

To use a different library:

```bash
--contentlibrary "My Custom Library"
```

## App Selection Methods

### Single App Update

```bash
--appid a3e0f5d2-000a-464f-998d-33d333b175d7
```

### Tag-Based Updates

Update all apps with a specific tag:

```bash
--qliksensetag "updateSheetThumbnails"
```

To set up tag-based updates:

1. **Create Tag** in QMC:

   - Name: `updateSheetThumbnails`
   - Description: `Apps that should get updated sheet icons`

2. **Tag Apps**: Apply the tag to target apps

3. **Run BSI**: Use the `--qliksensetag updateSheetThumbnails` option

The tag must exist in the QMC before the run. From BSI 6.0.0, a misspelled tag, or one that has been renamed, stops the run before its first app with exit code `1`. See [The tag must exist](/reference/qseow#qliksensetag-must-exist).

## Complete Configuration Example

### Environment Variables

```bash
# Server details
export BSI_QSEOW_CST_HOST="qlik-server.company.com"
export BSI_QSEOW_CST_SECURE="true"
export BSI_QSEOW_CST_PREFIX="form"

# Authentication
export BSI_QSEOW_CST_API_USER_DIR="Internal"
export BSI_QSEOW_CST_API_USER_ID="sa_api"
export BSI_QSEOW_CST_LOGON_USER_DIR="Internal"
export BSI_QSEOW_CST_LOGON_USER_ID="your-username"
export BSI_QSEOW_CST_LOGON_PWD="your-password"

# App selection
export BSI_QSEOW_CST_APP_ID="a3e0f5d2-000a-464f-998d-33d333b175d7"
export BSI_QSEOW_CST_QLIKSENSE_TAG="updateSheetThumbnails"

# Configuration
export BSI_QSEOW_CST_CONTENT_LIBRARY="Butler sheet thumbnails"
```

### Command Execution

Minimal command with environment variables

::: code-group

```bash [Bash]
butler-sheet-icons qseow create-sheet-thumbnails
```

```powershell [PowerShell]
butler-sheet-icons qseow create-sheet-thumbnails
```

:::

Full command example

::: code-group

```bash [Bash]
butler-sheet-icons qseow create-sheet-thumbnails \
  --host qlik-server.company.com \
  --appid a3e0f5d2-000a-464f-998d-33d333b175d7 \
  --apiuserdir Internal \
  --apiuserid sa_api \
  --logonuserdir Internal \
  --logonuserid your-username \
  --logonpwd your-password \
  --prefix form \
  --contentlibrary "Butler sheet thumbnails" \
  --pagewait 5 \
  --includesheetpart 2 \
  --headless true
```

```powershell [PowerShell]
butler-sheet-icons qseow create-sheet-thumbnails `
  --host qlik-server.company.com `
  --appid a3e0f5d2-000a-464f-998d-33d333b175d7 `
  --apiuserdir Internal `
  --apiuserid sa_api `
  --logonuserdir Internal `
  --logonuserid your-username `
  --logonpwd your-password `
  --prefix form `
  --contentlibrary "Butler sheet thumbnails" `
  --pagewait 5 `
  --includesheetpart 2 `
  --headless true
```

:::

## Advanced Configuration

### Sheet Filtering

```bash
# Exclude sheets by various criteria
--exclude-sheet-number 1 2
--exclude-sheet-title "Intro" "Help" "About"
--exclude-sheet-status private
--exclude-sheet-tag "excludeFromThumbnails"

# Blur sensitive sheets
--blur-sheet-number 3 5
--blur-sheet-title "Financial Data" "HR Dashboard"
--blur-sheet-tag "containsSensitiveData"
--blur-factor 8
```

::: tip Status-based exclusion in QSEoW
BSI can update icons for Public, Published, and Private sheets in both published and unpublished apps. Use `--exclude-sheet-status` only when you intentionally want to skip certain statuses (for example, leave private development sheets unchanged).
:::

### Image Options

```bash
# Custom screenshot settings
--imagedir ./screenshots
--includesheetpart 2          # Include sheet title
--pagewait 7                  # Wait longer for complex sheets
```

[The image directory](/guide/concepts/image-directory) says what is saved there, and that it is not cleaned up.

### Browser Configuration

```bash
# Browser selection
--browser chrome              # chrome is the only accepted value
--browser-version recommended # or stable, a channel, or an exact build
--headless false              # Show browser for debugging
```

### Logging

```bash
# Detailed logging
--loglevel debug              # or info, warn, error
```

## Security Considerations

### Network Security

- Ensure proper firewall rules for QRS (4242), Engine (4747) and the proxy service API (4243). Without 4243, runs still work but [sign the logon user out of their other sessions](#signing-out-fallback)
- Use HTTPS in production environments
- Consider VPN access for remote BSI execution

### Certificate Management

- Store certificates securely
- Treat the certificate and its key like a password that works for every user: whoever holds them can open Qlik Sense as any user who has an access pass. See [Who can sign in as whom](#login-method-session-who)
- Rotate certificates according to your security policy
- Use service accounts with minimal required permissions

### User Account Security

- Use dedicated service accounts for API access
- Apply principle of least privilege
- Consider using environment variables for credentials

## Troubleshooting

### Common Issues

**Certificate Errors**:

- Verify certificates are correctly exported and placed
- Check file permissions on certificate files
- Ensure certificates haven't expired

**Authentication Failures**:

- Verify user credentials and directories
- Check virtual proxy configuration
- Ensure service account has necessary permissions

**Version Compatibility**:

- Leave `--sense-version` out, unless [the log asks you to name the release](/guide/troubleshooting#wrong-qseow-version)
- Check QSEoW version in QMC → About
- Update BSI if using newer QSEoW version

**Content Library Issues**:

- Ensure library exists before running BSI
- Verify write permissions for API user
- Check library path accessibility

### Debug Mode

For troubleshooting, run with detailed logging:

```bash
butler-sheet-icons qseow create-sheet-thumbnails \
  --loglevel debug \
  --headless false \
  --pagewait 10
```

## Next Steps

- [Learn about sheet exclusion concepts](/guide/concepts/sheet-exclusion)
- [See QSEoW examples](/examples/qseow)
- [Explore browser management](/guide/concepts/browser-management)
