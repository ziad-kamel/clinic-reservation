import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches } from 'class-validator';

/** Exactly one emoji: a pictographic base, with an optional variation selector or skin tone, or joined with ZWJ (D-301). */
export const SPECIALTY_EMOJI_PATTERN =
  /^\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*$/u;

/** Used for create and update. Both names are required, in Arabic and English (FR-A2). The emoji is optional (D-301). */
export class SpecialtyDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @Length(2, 120)
  nameAr!: string;

  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @Length(2, 120)
  nameEn!: string;

  /** Send null to clear it on update. Leave it out on update to keep the current emoji. */
  @ApiPropertyOptional({ nullable: true, example: '🦷' })
  @IsOptional()
  @Matches(SPECIALTY_EMOJI_PATTERN, { message: 'emoji must be one emoji.' })
  emoji?: string | null;
}
