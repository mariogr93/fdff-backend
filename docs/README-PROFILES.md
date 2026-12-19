# Profiles module

> **Bounded context:** personal data of every account (`Profile`) and what an athlete adds (`CompetitorProfile`), kept apart from authentication.
> **Last verified against the code:** 2026-12-19. Decisions: `architecture/backend-implications.md` item 13.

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

## 3. Audit

`profile_audit` (`id`, `actor_account_id`, `target_account_id`, `changed_fields text[]`, `created_at`) records an edit made by someone other than the owner: field names only, never values. Written in the same transaction as the profile. No row when nothing changed or when the owner edits. No foreign keys, so the history outlives the accounts. Reads are not audited.

## 4. Privacy

Never log cédula, birthdate or phone. The repository reads only the code and constraint name of a database error, because the error detail holds the cédula. TypeORM query logging is off.

## 5. Design notes

- One port, `IProfileRepository.save(profile, audit | null)`, writes profile and audit in one transaction (the plan had a separate audit port; merged for atomicity).
- `AccountProfileOrmEntity` declares its foreign key with `@OneToOne('AccountOrmEntity')`, a string, so the slice imports no IAM ORM class. Renaming that class breaks it.
- Who may call what is decided by `@Roles` on the controller; `SaveProfileUseCase` decides only what is audited.

## 6. Open

- Cédula ownership (accepted risk, Mario 2026-12-16): anyone can claim an unused cédula first, and the owner can change it at any time. An admin fixes a disputed cédula.
- No rate limit on profile saves beyond the global 100 per minute (Mario, 2026-12-16). A signed-in account can test whether a cédula is registered; it learns nothing else.

## 7. File map

```
src/profiles/
├── domain/{profile.model,cedula,competitor-profile.model}.ts, enums/gender.enum.ts, exceptions/ (13)
├── application/ports/{profile.repository,competitor-profile.repository,account-directory}.ts
├── application/use-cases/{get-profile,save-profile,get-competitor-profile,save-competitor-profile}.use-case.ts, competitor-profile.view.ts
├── infrastructure/iam-account-directory.adapter.ts
├── infrastructure/persistence/{account-profile,profile-audit,competitor-profile}.orm-entity.ts, typeorm-{profile,competitor-profile}.repository.ts
├── presentation/{profiles,competitor-profiles}.controller.ts, dtos/{save-profile,profile-response,profile-summary-response,save-competitor-profile,competitor-profile-response}.dto.ts
├── testing/{fake-profile,fake-competitor-profile}.repository.ts, fake-account-directory.ts
└── profiles.module.ts
test/{profiles,competitor-profiles}.e2e-spec.ts
```
