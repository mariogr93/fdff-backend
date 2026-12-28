/** Everything the public may know about a judge. Never add personal data. */
export class PublicJudgeResponseDto {
  slug: string;
  firstName: string;
  lastName: string;
  judgeSinceYear: number | null;
  bio: string | null;
}

export class PublicJudgesPageResponseDto {
  data: PublicJudgeResponseDto[];
  total: number;
  page: number;
  limit: number;
}
