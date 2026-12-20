/** Returned once, to the coach who created the athlete. */
export class CreatedAthleteResponseDto {
  accountId: string;
  email: string;
  /** Hand it to the athlete. It opens one sign-in, then the athlete must set a password. Not shown again. */
  temporaryPassword: string;
}
