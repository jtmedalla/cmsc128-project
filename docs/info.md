# Info

Public office info, hotlines and the knowledge base (EP4). Hotlines is built;
the office info page, FAQ and the knowledge base are not.

- API: `apps/api/src/info/`
- Web: `apps/web/src/features/info/`

## Pages

- `/`: resident home. Offers reporting on Messenger (`VITE_MESSENGER_URL`) or
  through `/report`, a tracking-code box for `/status/:token`, and links to the
  pages below.
- `/info`: stub.
- `/info/hotlines`: emergency numbers, each a tap-to-call link: 911, then the
  public agencies from `GET /info/hotlines`. 911 stays on the page even when
  the agency list fails to load.
- `/faq`: stub until KB-grounded Q&A (US16, US17) is pulled in.
- `/privacy`, `/terms`: privacy policy (the FR41 notice) and terms of use,
  linked from the resident footer. Static text in `privacy-page.tsx` and
  `terms-page.tsx`; bump the "Last updated" date when it changes. Drafted by
  the team; MDRRMO must review it before go-live.

Info also owns the knowledge-base edit pages when they are built.

## API

`GET /info/hotlines` (public, no session) lists agencies that are public, active and have a contact number, by name, as `{ name, contactNumber }`. Admins manage them on `/dashboard/admin/agencies` (see [admin.md](admin.md)). The seeded numbers are placeholders until MDRRMO supplies the real ones.
