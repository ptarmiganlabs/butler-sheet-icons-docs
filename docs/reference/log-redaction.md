# Secret redaction in logs

::: warning Redaction is best-effort
Secret redaction is taken seriously: it runs on every log line, on crash dumps, and on the
`doctor check` JSON report, and there is deliberately no way to switch it off. It is still
best-effort. Redaction works by recognising known property names and known text patterns, and a
credential in a shape or place it does not recognise can reach the output intact — so there is no
guarantee that redaction is always complete and correct. Before sharing a log file, a crash dump,
or a diagnostic report outside your organisation, read it yourself first.
:::

Butler Sheet Icons automatically removes passwords, API keys, tokens, and other sensitive values from log output. This is on by default, requires no setup, and applies to every log message written during a run — including log messages emitted by third-party libraries, stack traces from unhandled errors, and crash dump files.

This page explains what is redacted, where the redaction happens, and what to do if you ever need to look at a redacted value while troubleshooting.

## What is redacted?

Two kinds of redaction run together. Both are best-effort and run automatically.

### Property names that are always redacted

When Butler Sheet Icons logs an options object — for example, the full command-line options passed to `qseow create-sheet-thumbnails` — any property whose name is on the list of known secret names is replaced with `***redacted***` before the object is written to the log.

The list covers the property names most likely to contain a credential, including (case-insensitive):

- `logonpwd`
- `apikey`, `apiKey`, `api_key`
- `apiToken`, `api_token`
- `password`, `pwd`, `passwd`
- `passphrase`
- `secret`, `token`
- `authorization`
- `accessKey`, `access_key`
- `clientSecret`, `client_secret`
- `BSI_CLOUD_API_KEY`, `BSI_QSEOW_CST_LOGON_PWD`, `BSI_QSEOW_CST_CERT_FILE`, `BSI_QSEOW_CST_CERTKEY_FILE`
- `cookie`, `set-cookie` — the headers that can hold a browser session. See [Cookies from Qlik Sense Cloud](#cookies). *(BSI 6.1.0 and later.)*

If you add a new option that carries a credential, add the property name to the secret-names list in the source code so it is redacted on the next run.

### Patterns that are always redacted in text

The redaction also matches common patterns in free text, so log messages and stack traces that mention secrets in passing are cleaned up as well. The text `[REDACTED]` is substituted for the matched value. The following patterns are recognised:

- **URLs with embedded credentials** — `https://user:secret@host/...` becomes `https://[REDACTED]@host/...`
- **Authorization headers** — `Authorization: Bearer eyJhbGciOi…` becomes `Authorization: Bearer [REDACTED]`. The same applies to `Basic …` and `Token …` schemes. From BSI 6.1.0 the value is also hidden after other words, and when there is no such word. See [Authorization headers](#authorization-headers).
- **`key=value` and `key:value` patterns** — `password=hunter2`, `api_key=abcdef`, `clientSecret: topsecret`, and similar. The recognised key names are close to the secret-names list above, but not identical: this pattern also matches a bare `auth`, and it does not match the `BSI_*` environment variable names. Note that a match written with a colon is rewritten using `=`, so `clientSecret: topsecret` appears in the log as `clientSecret=[REDACTED]`.
- **JSON-style quoted secrets** — `"password": "mysecret"` becomes `"password": "[REDACTED]"`.
- **Quoted values after a secret-named setting** — `--logonpwd "my pass phrase"` becomes
  `--logonpwd "[REDACTED]"`, and `logonpwd="my pass phrase"` becomes `logonpwd="[REDACTED]"`.
  Quoting is the usual way to pass a password containing spaces, and the whole quoted value is
  removed — not just its first word. *(BSI 5.0.0 and later.)*

#### Authorization headers

An `Authorization` header holds the key or the password that one program sends to another. It can end up in a log when an error message repeats the request that failed.

Up to BSI 6.0.1, the value was hidden only when it came after the word `Bearer`, `Basic` or `Token`. From BSI 6.1.0 it is also hidden after another word, such as `ApiKey` or `Negotiate`, and when there is no such word:

| In the message | In the log |
| --- | --- |
| `Authorization: Bearer eyJhbGciOi…` | `Authorization: Bearer [REDACTED]` |
| `Authorization: ApiKey 3f9a81c2…` | `Authorization: ApiKey [REDACTED]` |
| `Authorization: 3f9a81c2…` | `Authorization: [REDACTED]` |
| `Proxy-Authorization: Negotiate YIIGhgYGK…` | `Proxy-Authorization: Negotiate [REDACTED]` |

After `Bearer`, `Basic` or `Token`, any value is hidden. After another word, or without one, the value is hidden if it looks like a key: it has at least ten characters, and there is a digit in it, a capital letter right after a small one, or 24 small letters in a row. Messages such as `Authorization: required` and `Authorization header is missing` can therefore still be read.

A `Digest` header is not changed. It holds a one-time answer that is calculated from the password, not the password itself.

The API key that Butler Sheet Icons sends to Qlik Sense Cloud always comes after `Bearer`, so earlier versions hid it too.

#### One command-line shape is deliberately not redacted

A password given **without quotes**, as a separate word — `--logonpwd mypassword` — is **not**
removed from free text by these patterns. There is no way to tell that shape apart from ordinary
prose: `--logonpwd mypassword` and `Use --apikey instead.` look the same to a pattern matcher, so a
rule that hides the first also deletes the word "instead" from the second — and an earlier attempt
at exactly that rule removed useful words from Butler Sheet Icons' own error messages.

**In practice this does not expose your password**, because Butler Sheet Icons never writes your
command line to the log. Settings are redacted by *name* — anything called `logonpwd` or `apikey`
is replaced whatever it contains — which is reliable in a way pattern matching is not. The
interactive wizard does the same when it prints a command line for you to reuse. A command line
that is refused has [rules of its own](#refused-command-line).

The one thing to be aware of: if you paste your own command line into a support request or a GitHub
issue, **check it yourself first**. Butler Sheet Icons did not write that text and has not seen it.

### Cookies from Qlik Sense Cloud {#cookies}

::: warning Requires BSI 6.1.0 or later
In earlier versions, the debug log showed cookies in full. If you have a debug log from an earlier version, take out the `set-cookie` lines and the cookies below them before you share it.
:::

With `--loglevel debug` or `--loglevel silly`, the log shows the headers that Qlik Sense Cloud answers with. There can be cookies among them. A cookie can hold a session, and a session is as good as a password for as long as it lasts, so the log only says that there were cookies:

```
debug: CLOUD Got response 1 (headers): {
  "content-type": "application/json",
  "set-cookie": "***redacted***",
  "date": "Thu, 24 Dec 2026 14:22:46 GMT"
}
```

The other log levels, `info` among them, do not show these headers in any version.

### Pictures in the debug log {#pictures-in-the-debug-log}

::: warning Requires BSI 6.1.0 or later
In earlier versions, the debug log held every picture that was uploaded to Qlik Sense Cloud, as long rows of numbers. Anyone with the log can turn those numbers back into the picture, and see what is on the sheet. If you have a debug log from an earlier version, take out the lines with `"method":"put"` in them before you share it. Each of those lines holds a picture.
:::

A picture of a sheet can be just as confidential as a password. With `--loglevel debug` or `--loglevel silly`, the log shows the requests that are sent to Qlik Sense Cloud, but only says how large an uploaded picture is:

```
debug: CLOUD Sending request 1 using config: {"method":"put", … ,"data":"[657227 bytes]"}
```

The other log levels have no pictures in them in any version. Nor does the log of a run against Qlik Sense Enterprise on Windows, at any level.

## Where does the redaction happen?

The redaction is implemented in four places:

1. **In the logging pipeline.** Every log line that goes through the Winston logger is run through a redaction step before it is written to the console. This means secrets are redacted even if a third-party library tries to log them.
2. **In crash dump files.** Crash dump files apply the same best-effort **text-pattern** redaction to captured error messages and stack traces before they are written to disk.
3. **In the `doctor check` JSON report.** The document produced by
   [`doctor check --outputformat json`](/reference/doctor#doctor-json) is built to be attached to
   support issues, so every part of it — details, facts, evidence and suggested commands — passes
   through both the property-name and the text-pattern redaction before it is written. *(BSI 5.0.0
   and later.)*
4. **In the message that refuses a command line.** See
   [When a command line is refused](#refused-command-line). *(BSI 6.1.0 and later.)*

In all of these places, the redaction runs on the finished text. It cannot look inside encrypted blobs or pull secrets out of binary attachments.

### When a command line is refused {#refused-command-line}

::: warning Requires BSI 6.1.0 or later
Earlier versions repeated what was typed, passwords included. See [If an earlier version printed a password](#earlier-version-printed-a-password).
:::

When Butler Sheet Icons refuses a command line, it says what was wrong and repeats what was typed. It leaves out whatever may be a password:

| What was typed | What the message shows |
| --- | --- |
| A refused address, or other value, with a user name and a password in it | `[REDACTED]` in place of the whole value |
| An option that does not exist, with a value after `=` | The name of the option, and `[REDACTED]` as its value |
| Words that do not belong to any option | How many there were. The words themselves are not listed. |

The message still names the option, and the environment variable if the value came from one, so you can see which setting to correct:

```
error: option '--host <host>' value '[REDACTED]' from env 'BSI_QSEOW_CST_HOST' is invalid. Credentials are not part of the host - the logon user and the API user have their own options. Enter the host on its own, for example "sense.example.com".
```

```
error: unknown option '--apikye=[REDACTED]'
```

Words that do not belong to any option are usually the last part of a value that has a space in it and no quotes around it. That value can be a password, so the message says what to look for instead:

```
error: too many arguments for 'create-sheet-thumbnails'. Expected 0 arguments but got 1. A value with a space in it needs quotes around it.
```

Other refused values are still shown, because they help you find the mistake. Examples are an address with a path or a port in it, a number that is out of range, and a word that is not one of the accepted ones.

### If an earlier version printed a password {#earlier-version-printed-a-password}

Versions up to and including 6.0.1 could print a password when they refused a command line, for example when `--host` or `--tenanturl` was given an address with a user name and a password in it. Scheduled tasks, build servers and containers usually save what a program prints, so the password can be in a log file that other people can read.

Look at the saved output of runs that stopped at once, with a message that starts with `error: option`, `error: unknown option` or `error: too many arguments`. If there is a password or an API key in it, replace that password or key, and delete the log if you can.

## What does redacted output look like?

### Before

```
BSI.CORE 2026-06-24 10:30:45 debug: Options: {
  "host": "qlik.example.com",
  "engineport": 4747,
  "apikey": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.abc.def",
  "logonpwd": "hunter2",
  "tenanturl": "https://tenant.eu.qlikcloud.com"
}
```

### After

```
BSI.CORE 2026-06-24 10:30:45 debug: Options: {
  "host": "qlik.example.com",
  "engineport": 4747,
  "apikey": "***redacted***",
  "logonpwd": "***redacted***",
  "tenanturl": "https://tenant.eu.qlikcloud.com"
}
```

The non-secret properties are preserved as-is so the logs remain useful for troubleshooting. The `tenanturl` is left intact because it is a host name, not a credential. From BSI 5.1.0 a host that arrives with a password embedded in it — `https://user:password@host` — is refused at startup rather than accepted and redacted. From BSI 6.1.0 the message that refuses it [leaves the address out](#refused-command-line), so a credential can no longer reach the logs by that route in the first place.

## What if I need to see a redacted value?

There is no off switch for redaction. This is by design: silently disabling redaction in production is exactly the kind of mistake that leaks credentials into shared log files.

If you are troubleshooting a problem and the redacted value is what you need, the right approach is to look at the value in its original source — for example, the environment variable, the command-line flag, or the certificate file. Run Butler Sheet Icons with `--loglevel debug` to see the full log message; the surrounding non-secret fields will still be visible, which is usually enough to confirm the option was passed in correctly.

If you find yourself wanting to log a specific property that should be visible in debug output, that is a sign the property should not be on the secret-names list. In that case, raise an issue describing the use case rather than disabling redaction.

## What if the redaction is too aggressive?

If the redaction is matching text that is not actually a secret (for example, a long random-looking string that happens to look like a bearer token), please open an issue with the log line and a description of the false positive. The patterns are tuned to be conservative, but a balance has to be struck between false positives and false negatives.

## What is the difference between secret redaction in logs and in crash dumps?

Log redaction and crash dump redaction overlap, but they are not identical. Crash dumps reuse the same best-effort **text-pattern** redaction for error messages and stack traces, while normal log redaction also applies the secret-names list to object properties when Butler Sheet Icons logs structured option/config objects. A crash dump file should still be treated with care: the redaction makes accidental disclosure much less likely, but it is not a guarantee. Always read the file before sharing it.

## Related

- [Crash dump files](/guide/advanced/crash-dumps) — what is in a crash dump, where the files are written, and how to share them with support.
- [Environment variables](/guide/concepts/environment-variables) — how to set `BSI_LOG_LEVEL` and other environment variables on Windows, macOS, and Linux.
- [Security](/reference/security) — signing, disclosure, and other security topics.
