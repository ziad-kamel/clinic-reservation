import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../../auth/decorators/public.decorator';
import { DateQueryDto, DoctorListQueryDto, MonthQueryDto } from './doctor-browse.dto';
import { DoctorBrowseService } from './doctor-browse.service';

/** Doctors and free slots, for patients to browse (card 2.3, D-155). Public, like the clinic's own site. */
@ApiTags('doctors')
@Public()
@Controller('doctors')
export class DoctorBrowseController {
  constructor(private readonly browse: DoctorBrowseService) {}

  @Get()
  list(@Query() query: DoctorListQueryDto) {
    return this.browse.listDoctors(query.clinicId, query.specialtyId);
  }

  @Get(':id/availability')
  availability(@Param('id', ParseUUIDPipe) id: string, @Query() query: DateQueryDto) {
    return this.browse.availability(query.clinicId, id, query.date);
  }

  @Get(':id/bookable-dates')
  bookableDates(@Param('id', ParseUUIDPipe) id: string, @Query() query: MonthQueryDto) {
    return this.browse.bookableDates(query.clinicId, id, query.month);
  }
}
