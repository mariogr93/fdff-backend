export class JudgeProfileResponseDto {
  /** The public page is `/judges/{slug}`, visible only when published. */
  slug: string;
  judgeSinceYear: number | null;
  bio: string | null;
  showInPublicDirectory: boolean;
  /** An administrator's block. The judge cannot lift it. */
  hiddenByAdmin: boolean;
}
