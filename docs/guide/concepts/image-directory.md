# The image directory

Butler Sheet Icons (BSI) saves every picture it takes on the computer it runs on, before it uploads the thumbnails to Qlik Sense. The option `--imagedir` says where. Without it, the pictures go to `img` in the folder you run BSI from.

```bash
--imagedir /data/bsi-images
```

It is a working directory. What you get from a run is the thumbnails in Qlik Sense, and the files here are what was needed to make them.

| | |
| --- | --- |
| **You decide** | Where the directory is: a disk with more space, a faster disk, or a folder that your container has mounted |
| **BSI decides** | The folders in it, the names of the files and which files there are. Any release can change them, so [don't build a script on them](/guide/advanced/ci-cd#what-can-change-in-any-release) |

## What is in it

Each app has a folder of its own: `qseow/<app-id>` for client-managed Qlik Sense and `cloud/<app-id>` for Qlik Sense Cloud. This is what you find there today:

| File | What it is |
| --- | --- |
| `thumbnail-….png` | The picture of a sheet, one for each captured sheet |
| `thumbnail-…-blurred.png` | The [blurred](/guide/concepts/sheet-blurring) copy. There is one for every captured sheet, also if the sheet is not to be blurred in Qlik Sense |
| `overview-before.png`, `overview-after.png` | The [app overview](/guide/concepts/app-overview-screenshots) before and after the run |
| `loginpage-….png` | The Qlik Sense login page, when BSI signed in there |
| `sheet-<number>-failed.png` | What the browser was showing when a [sheet could not be captured](/guide/troubleshooting#picture-of-a-failed-sheet) |

::: warning Let only the right people read this directory
It holds readable pictures of all captured sheets, also of sheets that are blurred in Qlik Sense. The pictures of the login page are taken **with the user name and the password field filled in**.
:::

## BSI does not clean up {#no-clean-up}

The pictures are still there when the run has ended. What happens to them then depends on the app:

- **The app is in the next run too:** most pictures are replaced, because they have the same names. A run every night for the same apps therefore does not fill the disk.
- **The app is not in a run again**, for example because it was deleted or has lost its tag: its folder stays as it is.
- **A sheet is no longer captured**, because it was deleted or is excluded now: its old picture stays in the app's folder.

So the directory grows with the number of apps you have ever run BSI for. At the end of a run, the [run card](/guide/concepts/run-card) says how many files the run left there, and how large they are.

You can delete the whole directory when no run is using it. BSI creates it again, and the thumbnails in Qlik Sense are not affected. If you run BSI on a schedule, let the same schedule delete it from time to time. Keep it for as long as you may need the pictures to find out why a run failed.

## When a run fails {#when-a-run-fails}

The log says what went wrong, and the pictures often show why. Look at these first:

1. `sheet-<number>-failed.png`, if the log names it.
2. `overview-before.png`. If Qlik Sense had a message about the app, it is in this picture.
3. `loginpage-1.png` and `loginpage-2.png`, if BSI could not sign in. They show the login page before and after the user name and password were filled in.

They are worth having when you ask for help, but look at each picture before you send it. Issues on GitHub are public: don't attach pictures of the login page or of sheets that not everyone may see, and don't attach the whole directory.

## In a container {#in-a-container}

On a Linux host, the image directory also decides which user the container runs as. The container looks at who owns the folder you mounted there and becomes that user, so that the pictures belong to you. See [Writing thumbnails to a mounted folder on Linux](/guide/advanced/docker#writing-thumbnails-to-a-mounted-folder-on-linux).

- **Change both together.** If you give another directory with `--imagedir`, mount your folder at that place.
- **Use the option, not the environment variable.** The container finds the directory on the command line. It does not see `BSI_QSEOW_CST_IMAGE_DIR` or `BSI_QSCLOUD_CST_IMAGE_DIR`, and may then run as a user that can't write to your folder. If you don't give `--imagedir`, mount your folder at `/nodeapp/img`.

## See also

- [App overview screenshots](/guide/concepts/app-overview-screenshots)
- [Docker](/guide/advanced/docker)
- [CI/CD integration](/guide/advanced/ci-cd#artifacts-and-outputs)
