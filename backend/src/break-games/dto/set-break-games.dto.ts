import { ApiProperty } from '@nestjs/swagger';
import { ArrayUnique, IsArray, IsIn } from 'class-validator';
import { BREAK_GAME_KEYS, type BreakGameKey } from '../break-games.rules';

/** The games to switch off. Every other game stays on (D-377). */
export class SetBreakGamesDto {
  @ApiProperty({ enum: BREAK_GAME_KEYS, isArray: true, description: 'Games switched off. Empty turns them all on.' })
  @IsArray()
  @ArrayUnique()
  @IsIn(BREAK_GAME_KEYS, { each: true })
  disabled!: BreakGameKey[];
}
