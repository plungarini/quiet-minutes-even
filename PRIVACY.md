# Quiet Minutes privacy

Quiet Minutes has no accounts. It does not collect your name, e-mail, contacts, location or audio.

## Kept on your phone

Your settings, streak and minute history, stored by the Even Realities App for this plugin.

## Sent to the Quiet Minutes server

| What | When | Why | Kept |
| --- | --- | --- | --- |
| A random ID made by the app | with the next two items | so one person is counted once | with the item |
| That you joined a shared minute | during that minute | the live "you and N others" count | until the minute ends |
| Finished minutes: time, game, shared or solo | after each minute | community totals | 8 days; older ones are removed when new finished minutes arrive |
| Notification recipient ID from the Even Realities App, your time zone offset and reminder hours | when the widget refreshes | to send reminders at your hours | until unused for 60 days |

The widget request also carries your streak length, what that length becomes if you miss a day, and the date
of your last minute, so it can print the right streak. They are not stored.

The server runs on Cloudflare, which processes requests (including IP addresses) under its own terms. The app
does not store IP addresses. Cloudflare's per-request logs, which would record request addresses and the
values in them, are turned off for this server. If the server hits an error, Cloudflare's log of that error
may still include details of the request.

## Your choices

- Turn off reminder hours in Settings, or notifications in the Even Realities App.
- To have server data deleted, open an issue on this repository and include "Your ID", shown at the bottom of
  Settings. Notification data expires by itself after 60 days unused.
