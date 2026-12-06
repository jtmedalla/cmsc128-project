# Mail

Outgoing email for any module, through Nodemailer over SMTP. A platform module.

- API: `apps/api/src/mail/`

## Sending

Inject `Mailer` (the module is global) and call `send({ to, subject, text, html? })`. It never throws; it resolves to:

- `{ status: 'sent' }`
- `{ status: 'disabled' }`: `SMTP_HOST` is unset, so only the masked recipient (`n***@example.com`) and subject were logged. The body isn't, since it can hold secrets such as an invite link. The app runs normally.
- `{ status: 'failed', error }`: the send failed and was logged as a warning, with the recipient masked. Callers decide what to tell the user.

Connecting, the greeting and each socket read time out after 10, 10 and 20 seconds, so a dead server fails the send instead of hanging it. Sends still run inside the caller's request until they move to `jobs`.

## Configuration

| Variable    | Value                                                                                                                        |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `SMTP_HOST` | The provider's SMTP host. Unset disables email                                                                               |
| `SMTP_PORT` | 587 by default (STARTTLS); 465 uses TLS from the start                                                                       |
| `SMTP_USER` | Login, if the provider needs one                                                                                             |
| `SMTP_PASS` | Password or API key                                                                                                          |
| `MAIL_FROM` | Sender, e.g. `MIGO <noreply@example.com>`; required with `SMTP_HOST`, and must be an address the provider lets you send from |

Any SMTP provider works; switching is a variable change. Render's free tier blocks outbound ports 25, 465 and 587, so use a provider that also listens on 2525 (Brevo, Mailgun, SendGrid, Postmark and others do) and set `SMTP_PORT=2525`.

Locally, [Mailpit](https://mailpit.axllent.org/) catches mail without sending it: `docker run --rm -p 1025:1025 -p 8025:8025 axllent/mailpit`, then `SMTP_HOST=localhost`, `SMTP_PORT=1025` and any `MAIL_FROM`; read it at <http://localhost:8025>.
