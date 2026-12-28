# Profiles module

> **Bounded context:** personal data of every account (`Profile`), what an athlete adds (`CompetitorProfile`) and what a judge adds (`JudgeProfile`), kept apart from authentication.
> **Last verified against the code:** 2026-12-27. Decisions: `architecture/backend-implications.md` item 13.

## 1. Rules

- Every role (ADMIN, JUDGE, COACH, ATHLETE) completes a profile: cédula, first name, last name, gender, birthdate. Phone is optional. No photo yet (needs an upload route).
- A row in `account_profiles` exists only when the profile is complete. **No profile = incomplete**: `GET /profiles/me` answers `404 ProfileNotFoundException`, and the frontend sends the person to the profile page.
- The API does not block other routes for an incomplete profile. Competition registration will check completeness itself.
- During a restricted session (temporary password not yet changed), every profile route answers `403 PasswordChangeRequiredException`, like other guarded routes.

| Field | Rule (in `Profile` and `Cedula`) | Exception (400) |
| --- | --- | --- |
| `cedula` | hyphens and spaces removed, then exactly 11 digits; unique across accounts; no check digit | `InvalidCedulaException`, `CedulaAlreadyRegisteredException` |
| `firstName`, `lastName` | trimmed, 1 to 100 characters | `InvalidProfileNameException` |
| `gender` | `MALE` or `FEMALE` | validation `400` (HTTP); `InvalidGenderException` (other callers) |
| `birthdate` | `YYYY-MM-DD`, a real date from 1900-01-01 up to yesterday (UTC) | `InvalidBirthdateException` |
| `phone` | optional; trimmed, blank or `null` clears it; 7 to 20 characters of digits, spaces, `+ - ( )` | `InvalidPhoneException` |

## 2. HTTP API

Guards at class level: `JwtAuthGuard`, `RolesGuard`, `@Roles(every role)`; two methods narrow the roles.

| Method | Path | Roles | Success | Errors |
| --- | --- | --- | --- | --- |
| `GET` | `/profiles/me` | all | `200` profile | `404 ProfileNotFoundException` |
| `PUT` | `/profiles/me` | all | `200` profile | `400` field rules above |
| `GET` | `/profiles/:accountId` | ADMIN | `200` profile | `404 ProfileNotFoundException`, `403 ForbiddenRoleException` |
| `GET` | `/profiles/:accountId/summary` | ADMIN, JUDGE | `200` summary | `404 ProfileNotFoundException`, `403 ForbiddenRoleException` |
| `PUT` | `/profiles/:accountId` | ADMIN | `200` profile | `400` field rules, `404 ProfileAccountNotFoundException`, `403` |

`PUT` creates or replaces the whole profile. Body `{ cedula, firstName, lastName, gender, birthdate, phone? }`; unknown fields are `400`. Response:

```json
{ "accountId": "uuid", "cedula": "00112345678", "firstName": "Ana", "lastName": "Pérez",
  "gender": "FEMALE", "birthdate": "1995-04-30", "phone": null }
```

Summary (decided 2026-12-16: cédula and birthdate stay private from judges): `{ accountId, firstName, lastName, gender, age, phone }`, where `age` is whole years today (UTC), from `Profile.ageOn()`.

Only the owner and ADMIN receive the full cédula and birthdate. Masking the cédula in admin views is a frontend rule. Coaches reading their linked athletes' profiles is not built.

### Competitor profile (step 4)

What an athlete adds to the account profile: height, current weight and one optional coach. Stored in `competitor_profiles` (PK and FK `account_id` → `account_profiles`, `ON DELETE CASCADE`; `coach_account_id` → `accounts`, `ON DELETE SET NULL`). Preferred categories wait for the categories slice.

| Method | Path | Roles | Success | Errors |
| --- | --- | --- | --- | --- |
| `GET` | `/profiles/me/competitor` | ATHLETE | `200` | `404 CompetitorProfileNotFoundException` |
| `PUT` | `/profiles/me/competitor` | ATHLETE | `200` | `400` rules below, `409 ProfileRequiredException` |
| `GET` | `/profiles/:accountId/competitor` | ADMIN | `200` | `404 CompetitorProfileNotFoundException` |
| `PUT` | `/profiles/:accountId/competitor` | ADMIN | `200`, audited | `400`, `404 ProfileAccountNotFoundException`, `409` |

`PUT` replaces the whole record; every field is optional and `null` or a missing field clears it. Body `{ heightCm?, weightKg?, coachAccountId? }`. Response `{ accountId, heightCm, weightKg, coach: { accountId, displayName } | null }`.

| Field | Rule (in `CompetitorProfile`) | Exception (400) |
| --- | --- | --- |
| `heightCm` | whole centimetres, 100 to 250 | `InvalidHeightException` |
| `weightKg` | 30 to 250, rounded to one decimal | `InvalidWeightException` |
| `coachAccountId` | an ACTIVE coach when set or changed (from `GET /coaches`); an unchanged link to a coach deactivated later is kept | `CoachNotAvailableException` |

Also: only an ATHLETE has one (`NotAnAthleteException`, 400), and the account profile must exist first (`ProfileRequiredException`, 409). The slice asks IAM about coaches and roles through the `IAccountDirectory` port, implemented with IAM's exported use cases. Admin edits write `profile_audit` rows naming `heightCm`, `weightKg` or `coachAccountId`.

### Coach-created athletes (step 5)

An ACTIVE coach creates an athlete linked to them. Routes under `/coaches/me/athletes` (class-level `@Roles(COACH)`); the coach is always the signed-in account, so there is no coach id in the path or the body.

| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| `POST` | `/coaches/me/athletes` | `201 { accountId, email, temporaryPassword }` | `400` validation, `InvalidCedula`, `InvalidBirthdate`, `InvalidHeight`, `InvalidWeight`, `CoachNotAvailable`, `CedulaAlreadyRegistered`, `AccountAlreadyExists` (email taken) |
| `GET` | `/coaches/me/athletes` | `200 [{ accountId, email, firstName, lastName, status }]`, by last then first name | |

Body: `email` plus the personal data of `PUT /profiles/me` (cédula, names, gender, birthdate, optional phone) and optional `heightCm` and `weightKg`. There is no role or coach field; unknown fields are refused.

`CreateCoachedAthleteUseCase`: validates `Profile` and `CompetitorProfile` first, requires the coach to be ACTIVE, checks the cédula is free, then asks IAM to create the account (`ProvisionAthleteUseCase`: ACTIVE ATHLETE, random real password nobody sees, temporary password with no expiry). It stores both profiles and one `profile_audit` row (actor = the coach, field names only) in one transaction (`ICoachedAthleteRepository.create`). If that fails (a cédula race), `DiscardProvisionedAccountUseCase` deletes the account, only if it never signed in, and the error is rethrown.

The temporary password (`Fdff$` + a word + 4 digits, for example `Fdff$Tigre4827`) is in the response once, stored only as a hash and never logged. The athlete signs in with it once, gets the restricted session, and must set a password; the profile gate is skipped because the profiles already exist. A coach reads only the list for now; reading and editing an athlete's full profile waits (`NEXT-FEATURES.md`).

### Judge data and the public directory (step 6)

A judge adds an optional year (1950 to now), an optional bio (1000 characters) and their consent to be listed. Stored in `judge_profiles` (PK and FK `account_id` → `account_profiles`, `ON DELETE CASCADE`). Decisions: `architecture/backend-implications.md` item 13.

| Method | Path | Access | Success | Errors |
| --- | --- | --- | --- | --- |
| `GET` | `/judges?page&limit` | public | `200 { data, total, page, limit }` (20 per page, at most 100), by last name, then first name | `400` |
| `GET` | `/judges/:slug` | public | `200 { slug, firstName, lastName, judgeSinceYear, bio }` | `404 JudgeNotFoundException` |
| `GET` | `/profiles/me/judge` | JUDGE | `200 { slug, judgeSinceYear, bio, showInPublicDirectory, hiddenByAdmin }` | `404 JudgeProfileNotFoundException` |
| `PUT` | `/profiles/me/judge` | JUDGE | `200`; body `{ judgeSinceYear?, bio?, showInPublicDirectory }` | `400`, `409 ProfileRequiredException`, `409 JudgeNameTakenException` |
| `GET` | `/profiles/judges?page&limit` | ADMIN | every judge account with email, status, name and directory state, newest first | `403` |
| `PUT` | `/profiles/:accountId/judge/visibility` | ADMIN | `204`; body `{ hidden }`; audited as `hiddenByAdmin` | `404 JudgeProfileNotFoundException` |

- A judge is public when the account is ACTIVE, they opted in and no admin hid them. Unknown, not opted in, hidden and deactivated all answer the same `404`.
- Only the judge writes their data. An admin can only block or unblock; saving judge data never lifts the block, and unblocking never publishes a judge who did not opt in.
- The public answer never holds email, phone, cédula, birthdate or account id.
- **Address and names.** The `slug` comes from the name (`ana-perez`) and is unique between judges, so names differing only in case, accents or spacing (`ñ` counts as `n`) are the same name: the judge saved second adds a second name or second last name (`409 JudgeNameTakenException`). Renaming a judge (`PUT /profiles/me` or `/profiles/:accountId`) moves the address in the same transaction, or fails with that `409`; the old address answers `404`.

## 3. Audit

`profile_audit` (`id`, `actor_account_id`, `target_account_id`, `changed_fields text[]`, `created_at`) records an edit made by someone other than the owner: field names only, never values. Written in the same transaction as the profile. No row when nothing changed or when the owner edits. Hiding or unhiding a judge writes one row (`hiddenByAdmin`). No foreign keys, so the history outlives the accounts. Reads are not audited.

## 4. Privacy

Never log cédula, birthdate or phone. The repository reads only the code and constraint name of a database error, because the error detail holds the cédula. TypeORM query logging is off.

## 5. Design notes

- One port, `IProfileRepository.save(profile, audit | null)`, writes profile and audit in one transaction (the plan had a separate audit port; merged for atomicity).
- `AccountProfileOrmEntity` declares its foreign key with `@OneToOne('AccountOrmEntity')`, a string, so the slice imports no IAM ORM class. Renaming that class breaks it.
- Who may call what is decided by `@Roles` on the controller; `SaveProfileUseCase` decides only what is audited.
- Creating a coached athlete spans two slices with no shared transaction: IAM creates the account, this slice stores the profiles, and a failure discards the account (compensation). Everything that can be validated is checked before the account exists, so the discard only covers a cédula race.

## 6. Open

- Cédula ownership (accepted risk, Mario 2026-12-16): anyone can claim an unused cédula first, and the owner can change it at any time. An admin fixes a disputed cédula.
- No rate limit on profile saves beyond the global 100 per minute (Mario, 2026-12-16). A signed-in account can test whether a cédula is registered; it learns nothing else.

## 7. File map

```
src/profiles/
├── domain/{profile.model,cedula,competitor-profile.model,judge-profile.model,judge-slug}.ts, enums/gender.enum.ts, exceptions/ (20)
├── application/ports/{profile.repository,competitor-profile.repository,coached-athlete.repository,judge-profile.repository,account-directory}.ts
├── application/use-cases/{get-profile,save-profile,get-competitor-profile,save-competitor-profile,create-coached-athlete,list-coached-athletes,get-judge-profile,save-judge-profile,set-judge-visibility,list-judge-accounts,list-public-judges,get-public-judge}.use-case.ts, competitor-profile.view.ts
├── infrastructure/iam-account-directory.adapter.ts
├── infrastructure/persistence/{account-profile,profile-audit,competitor-profile,judge-profile}.orm-entity.ts, typeorm-{profile,competitor-profile,coached-athlete,judge-profile}.repository.ts
├── presentation/{profiles,competitor-profiles,coached-athletes,judge-profiles,judges}.controller.ts, dtos/{save-profile,profile-response,profile-summary-response,save-competitor-profile,competitor-profile-response,create-coached-athlete,created-athlete-response,coached-athlete-response,save-judge-profile,set-judge-visibility,judges-list-request,judge-profile-response,public-judge-response,judge-account-response}.dto.ts
├── testing/{fake-profile,fake-competitor-profile,fake-coached-athlete,fake-judge-profile}.repository.ts, fake-account-directory.ts
└── profiles.module.ts
test/{profiles,competitor-profiles,coached-athletes,judges-directory}.e2e-spec.ts
```
