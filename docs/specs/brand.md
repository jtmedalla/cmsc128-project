# Brand

How MIGO names and presents itself. Exact color values live in the web app's theme, [`apps/web/src/index.css`](../../apps/web/src/index.css).

## Name

**Project MIGO**: Miagao Incident Gateway for Operations.

"MIGO" plays on "amigo" (friend). It's approachable and easy to recall for residents reporting emergencies. The backronym signals its institutional job as MDRRMO's central intake system.

## Taglines

- "Kaibigan sa Oras ng Sakuna"
- "One Chat Away From Help."

## Logo

A firefighter helmet ([`apps/web/public/logo.svg`](../../apps/web/public/logo.svg)), based on [SVG Repo's firefighter helmets](https://www.svgrepo.com/vectors/firefighter-helmet/).

## Colors

| Role     | Token                                               | Use                                                       |
| -------- | --------------------------------------------------- | --------------------------------------------------------- |
| Navy     | `--primary`                                         | Main brand color, drawn from MDRRMO's uniform             |
| Orange   | `--highlight`                                       | Accent only: the logo, focus rings, a few calls to action |
| Semantic | `--success`, `--warning`, `--destructive`, `--info` | Status and feedback                                       |
| Facility | `--facility-*`                                      | Facility pins on the responders' map                      |

### Facility colors

Agency colors where they don't clash with the severity pins (red, orange, amber, sky blue) or MIGO's navy; a neutral pick where no agency color fits.

| Facility   | Color  | From                                                     |
| ---------- | ------ | -------------------------------------------------------- |
| Evacuation | Green  | ISO 7010 safe-condition signs (Signal Green, ISO 3864-4) |
| Health     | Teal   | DOH green, shifted to teal to stay apart from evacuation |
| Police     | Indigo | PNP's dark blue, apart from "Low" blue and MIGO's navy   |
| Fire       | Pink   | BFP red, shifted to pink so it never reads as "Critical" |
| Barangay   | Purple | None; DILG's yellow and red clash with severity          |
| MDRRMO     | Slate  | None; OCD/NDRRMC publish no color                        |

Agency seals and logos aren't used on pins; government seals need authorization.

### Search result

The map's place search marks its result in navy `--primary`: a teardrop pin for a place, a dashed outline for a barangay. On the map, shape says what a marker is: incidents are round, facilities square, and only the search result is a teardrop, so it reads apart even without color. Navy is the one brand color no pin uses, so the result reads as "where you searched", not as data. The usual red map pin isn't used because red is "Critical" here, and orange is "High". In the dark theme `--primary` turns light slate blue, close to the MDRRMO facility slate, so there the shape carries the difference.

## Typography

[Public Sans](https://fonts.google.com/specimen/Public+Sans), a highly legible sans-serif.
