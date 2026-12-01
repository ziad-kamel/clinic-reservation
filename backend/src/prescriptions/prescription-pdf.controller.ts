import { Controller, Get, Param, ParseUUIDPipe, Query, Res, StreamableFile } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { PdfQueryDto } from './dto/prescription-pdf.dto';
import { PrescriptionsService } from './prescriptions.service';

/**
 * Printable prescriptions and a patient's own list (card 4.3). Open to any signed-in subject:
 * the service decides who may see which prescription.
 */
@ApiTags('prescription-pdf')
@Controller()
export class PrescriptionPdfController {
  constructor(private readonly prescriptions: PrescriptionsService) {}

  @Get('prescriptions/:id/pdf')
  async pdf(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PdfQueryDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const bytes = await this.prescriptions.pdf(actor, id, query.locale);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="prescription-${id}.pdf"`,
      'Cache-Control': 'no-store',
    });
    return new StreamableFile(bytes);
  }

  @Get('me/prescriptions')
  mine(@CurrentUser() actor: AuthUser) {
    return this.prescriptions.forMe(actor);
  }
}
