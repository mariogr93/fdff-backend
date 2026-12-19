/** The coach an athlete picked. */
export class CompetitorCoachDto {
  accountId: string;
  displayName: string;
}

export class CompetitorProfileResponseDto {
  accountId: string;
  heightCm: number | null;
  weightKg: number | null;
  coach: CompetitorCoachDto | null;
}
