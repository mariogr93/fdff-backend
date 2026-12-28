# Domain

| Term | Meaning |
| --- | --- |
| Account | Login identity (email, password hash) with a role: ADMIN, JUDGE, COACH, ATHLETE |
| CoachProfile | A COACH account's public display name (platform or gym), shown in the athletes' coach selector. Trimmed, 2 to 80 characters, unique ignoring case |
| Profile (`account_profiles`) | Personal data every account completes, whatever its role: cédula, first name, last name, gender, birthdate, optional phone. Stored only when complete, so "no profile" means "incomplete" |
| CompetitorProfile | What an athlete adds to the Profile: height (100 to 250 cm), current weight (30 to 250 kg, one decimal) and one optional coach, who must be ACTIVE when chosen. Preferred categories and photo are not built |
| JudgeProfile | What a judge adds to the Profile for the public directory: the year they became a judge, a short bio and their consent to be listed. No two judges share a first and last name (case and accents ignored) |
| Athlete | A physical competitor: an ATHLETE account with a Profile and, optionally, a CompetitorProfile. Signs up alone or is created by a coach |
| Coach-created athlete | An ATHLETE account a coach creates: starts ACTIVE, linked to that coach, with the profiles filled in and a one-time temporary password the athlete must replace at first sign-in |
| Cédula | Dominican national ID: 11 digits, stored without hyphens or spaces, unique per account, no check-digit validation. Personal data: never logged |
| Category / CategoryDefinition | Competitive branch with rules on gender, age, height and weight |
| Competition | An official federation show (sanctioned event) |
| EventRegistration | One athlete × one category × one competition, with its own status |
| Weigh-In / Check-In | Physical validation of an athlete against a category's rules |

Naming: never `User` for physical or competition data; never `Type` or `Division` for Category.

## Lifecycles

- `Account.status` is `PENDING | ACTIVE | INACTIVE`. Athlete and coach signups start `ACTIVE` and sign in at once (2026-12-20); judges and admins are created `ACTIVE` by an admin, so they never self-register. `PENDING` is kept for a future judge-request flow and nothing produces it today.
- `EventRegistration.status` will be `PENDING | APPROVED | REJECTED`. A judge approves a registration so an athlete can compete.
- There is no `APPROVED` or `REJECTED` account status and no `AccountNotApprovedException`. Deactivating an account revokes its access.

## Business rules

- An athlete can register in several categories of one competition; each EventRegistration is approved or rejected independently.
- A registration is valid only for categories whose gender, age, height and weight rules the athlete meets.
- Required athlete data: cédula, first name, last name, plus every attribute the chosen categories depend on. Reject a registration missing one.
- Athletes register themselves or through a coach; each registration records team name, coach name, and who submitted it.
- ADMIN creates judge accounts. ADMIN and JUDGE create competitions and categories, approve or reject registrations (individually or in bulk), and edit athlete data. All edits are audited.
- Bulk operations return per-item success or failure, never all-or-nothing silently.
- The judges directory is public. It lists only ACTIVE judges who opted in; an ADMIN can hide one, and the judge cannot undo that.
- Every account completes its Profile after signing in. The frontend enforces it; the API does not block other routes. ADMIN reads and edits any Profile, JUDGE reads any Profile without cédula or birthdate (age instead), and an edit by someone other than the owner is audited (field names only).

Pending decisions: `docs/architecture/backend-implications.md`.
