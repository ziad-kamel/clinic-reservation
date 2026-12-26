import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import {
  CreateLabPatientDto,
  SaveLabResultDto,
  LabBookingsQueryDto,
  LabBookingTestsDto,
  LabPatientSearchQueryDto,
  PatientLabBookDto,
  StaffLabBookDto,
  StaffLabBookingDto,
} from './dto/lab-booking.dto';
import { PdfQueryDto } from '../prescriptions/dto/prescription-pdf.dto';
import {
  OutsideReportPdfQueryDto,
  OutsideReportQueryDto,
  SaveOutsideNoteDto,
} from './dto/lab-outside.dto';
import { LabOutsideService } from './lab-outside.service';
import { LabChronicDiseasesService } from './lab-chronic.service';
import { ChronicDiseaseDto } from './dto/lab-chronic.dto';
import { LabReportService } from './lab-report.service';
import { LabService } from './lab.service';
import { LabDayService } from './lab-day.service';
import { LabDayQueryDto } from './dto/lab-day.dto';
import { LabTestsService } from './lab-tests.service';
import { offerPriceFor } from './lab.rules';
import { LabTestDto, SetMainLabTestDto } from './dto/lab-test.dto';

/** Headers for a printable PDF: shown inline, never cached. */
function pdfResponse(res: Response, bytes: Buffer, filename: string): StreamableFile {
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="${filename}"`,
    'Cache-Control': 'no-store',
  });
  return new StreamableFile(bytes);
}

/** Front-desk lab booking (card 12.2). Staff role only. Lab staff have no access here. */
@ApiTags('staff-lab')
@Roles('staff')
@Controller('staff')
export class StaffLabController {
  constructor(
    private readonly lab: LabService,
    private readonly manage: LabTestsService,
    private readonly chronic: LabChronicDiseasesService,
    private readonly labDay: LabDayService,
  ) {}

  /** The lab bookings made on one clinic day, for the front desk's lab booking table (card F, D-313). */
  @Get('lab-bookings')
  dayBookings(@CurrentUser() actor: AuthUser, @Query() query: LabDayQueryDto) {
    return this.labDay.dayBookings(actor.clinicId, query.date);
  }

  /** The front desk confirms a guest's lab offer booking (D-354). */
  @Post('guest-offer-bookings/:id/confirm')
  confirmGuestBooking(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.labDay.confirmGuest(actor, id);
  }

  /** Confirms an online-booked lab booking at the front desk (card F, D-313). */
  @Post('lab-bookings/:id/confirm')
  confirmBooking(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.labDay.confirm(actor, id);
  }

  /** The chronic diseases a booking can pick (card 12.12). */
  @Get('lab-chronic-diseases')
  chronicDiseases(@CurrentUser() actor: AuthUser) {
    return this.chronic.activeList(actor.clinicId).then((items) => ({ items }));
  }

  /** Adds a lab-to-lab test from the front-desk booking screen (card 12.11). */
  @Post('lab-tests/outside')
  createOutsideTest(@CurrentUser() actor: AuthUser, @Body() dto: LabTestDto) {
    return this.manage.createOutside(actor, dto);
  }

  @Get('lab-tests')
  tests(@CurrentUser() actor: AuthUser) {
    return this.lab.listTests(actor.clinicId);
  }

  @Post('lab-bookings/preview')
  preview(@CurrentUser() actor: AuthUser, @Body() dto: StaffLabBookingDto) {
    return this.lab.preview(actor.clinicId, dto.patientId, dto.testIds);
  }

  @Post('lab-bookings')
  book(@CurrentUser() actor: AuthUser, @Body() dto: StaffLabBookDto) {
    return this.lab.book(
      actor,
      dto.patientId,
      dto.testIds,
      'desk',
      dto.gender,
      dto.chronicDiseaseIds ?? [],
    );
  }

  /** Records the full payment for a lab booking at the front desk (card 12.5, D-240). */
  @Post('lab-bookings/:id/payment')
  pay(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.lab.recordPayment(actor, id);
  }

  /** The receipt of a lab booking to print (card 12.5). */
  @Get('lab-bookings/:id/receipt')
  receipt(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.lab.receipt(actor.clinicId, id);
  }
}

/** The main lab tests list (card B). Front-desk staff and marketers read it; lab staff pick it on the lab tests page. */
@ApiTags('lab')
@Roles('staff', 'marketer')
@Controller('main-lab-tests')
export class MainLabTestsController {
  constructor(
    private readonly manage: LabTestsService,
    private readonly lab: LabService,
  ) {}

  /** Each main test with its price, and the offer price when an offer covers it (no patient-type discount). */
  @Get()
  async list(@CurrentUser() actor: AuthUser) {
    const tests = await this.manage.mainList(actor.clinicId);
    const offers = await this.lab.offerForEachTest(
      actor.clinicId,
      new Date(),
      tests.map((test) => ({ id: test.id, price: Number(test.price) })),
    );
    const items = tests.map((test) => {
      const { finalPrice, offerDiscountPercent } = offerPriceFor(
        offers.get(test.id) ?? null,
        test.id,
        Number(test.price),
      );
      return { ...test, offerDiscountPercent, finalPrice };
    });
    return { items };
  }
}

/** The signed-in patient's lab booking on the main page (card 12.2). Patients only. */
@ApiTags('lab')
@Controller('me')
export class MeLabController {
  constructor(
    private readonly lab: LabService,
    private readonly reports: LabReportService,
  ) {}

  @Get('lab-tests')
  tests(@CurrentUser() actor: AuthUser) {
    return this.lab.listTests(actor.clinicId);
  }

  /** The signed-in patient's published lab results (card 12.6, D-245). */
  @Get('lab-results')
  results(@CurrentUser() actor: AuthUser) {
    return this.lab.resultsForPatient(actor);
  }

  /** The printable report of one of the patient's published lab results (card 12.7). */
  @Get('lab-results/:id/report.pdf')
  async report(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PdfQueryDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const bytes = await this.reports.forPatient(actor, id, query.locale);
    return pdfResponse(res, bytes, `lab-results-${id}.pdf`);
  }

  @Post('lab-bookings/preview')
  preview(@CurrentUser() actor: AuthUser, @Body() dto: LabBookingTestsDto) {
    return this.lab.previewForPatient(actor, dto.testIds);
  }

  @Post('lab-bookings')
  book(@CurrentUser() actor: AuthUser, @Body() dto: PatientLabBookDto) {
    return this.lab.bookForPatient(actor, dto.testIds, dto.gender);
  }
}

/** The lab's booked-tests list (card 12.3). Lab role only. Lab staff see prices and the total. */
@ApiTags('lab-bookings')
@Roles('lab')
@Controller('lab')
export class LabStaffController {
  constructor(
    private readonly lab: LabService,
    private readonly reports: LabReportService,
    private readonly manage: LabTestsService,
    private readonly outside: LabOutsideService,
    private readonly chronic: LabChronicDiseasesService,
  ) {}

  /** Every chronic disease on the lab's list, the removed ones too (card 12.12). */
  @Get('chronic-diseases/manage')
  manageChronicDiseases(@CurrentUser() actor: AuthUser) {
    return this.chronic.list(actor.clinicId).then((items) => ({ items }));
  }

  /** The chronic diseases a booking can pick (card 12.12). */
  @Get('chronic-diseases')
  chronicDiseases(@CurrentUser() actor: AuthUser) {
    return this.chronic.activeList(actor.clinicId).then((items) => ({ items }));
  }

  @Post('chronic-diseases')
  createChronicDisease(@CurrentUser() actor: AuthUser, @Body() dto: ChronicDiseaseDto) {
    return this.chronic.create(actor, dto);
  }

  @Put('chronic-diseases/:id')
  updateChronicDisease(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChronicDiseaseDto,
  ) {
    return this.chronic.update(actor, id, dto);
  }

  @Delete('chronic-diseases/:id')
  removeChronicDisease(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.chronic.remove(actor, id);
  }

  @Post('chronic-diseases/:id/restore')
  restoreChronicDisease(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.chronic.restore(actor, id);
  }

  /** Adds a lab-to-lab test from the booking screen (card 12.11). */
  @Post('tests/outside')
  createOutsideTest(@CurrentUser() actor: AuthUser, @Body() dto: LabTestDto) {
    return this.manage.createOutside(actor, dto);
  }

  /** The lab-to-lab sheet for one day, grouped by test name (card 12.11). */
  @Get('outside/report')
  outsideReport(@CurrentUser() actor: AuthUser, @Query() query: OutsideReportQueryDto) {
    return this.outside.report(actor.clinicId, query.date);
  }

  /** The lab-to-lab sheet for one day as a PDF, to send with the blood (card 12.11). */
  @Get('outside/report.pdf')
  async outsideReportPdf(
    @CurrentUser() actor: AuthUser,
    @Query() query: OutsideReportPdfQueryDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const bytes = await this.outside.pdf(actor, query.date, query.locale);
    return pdfResponse(res, bytes, `lab-to-lab-${query.date}.pdf`);
  }

  /** Saves the note for one patient's lab-to-lab test (card 12.11). An empty note clears it. */
  @Put('outside/items/:itemId/note')
  saveOutsideNote(
    @CurrentUser() actor: AuthUser,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: SaveOutsideNoteDto,
  ) {
    return this.outside.saveNote(actor, itemId, dto.note ?? null);
  }

  /** Every lab test, with the removed ones, for the management page (card 12.8). */
  @Get('tests/manage')
  manageTests(@CurrentUser() actor: AuthUser) {
    return this.manage.list(actor.clinicId).then((items) => ({ items }));
  }

  @Post('tests')
  createTest(@CurrentUser() actor: AuthUser, @Body() dto: LabTestDto) {
    return this.manage.create(actor, dto);
  }

  @Put('tests/:id')
  updateTest(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LabTestDto,
  ) {
    return this.manage.update(actor, id, dto);
  }

  /** Removes a test from new bookings. Past bookings and reports keep it (card 12.8). */
  @Delete('tests/:id')
  removeTest(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.manage.remove(actor, id);
  }

  /** Adds a test to the main list or takes it off (card B). */
  @Put('tests/:id/main')
  setMainTest(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetMainLabTestDto,
  ) {
    return this.manage.setMain(actor, id, dto.main);
  }

  @Post('tests/:id/restore')
  restoreTest(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.manage.restore(actor, id);
  }

  @Get('bookings')
  list(@CurrentUser() actor: AuthUser, @Query() query: LabBookingsQueryDto) {
    return this.lab.listBookings(actor.clinicId, query.page, query.pageSize);
  }

  /** Lab tests a guest booked from a lab offer card (D-353). Not lab bookings yet: no payment or results. */
  @Get('guest-offer-bookings')
  guestOfferBookings(@CurrentUser() actor: AuthUser) {
    return this.lab.guestOfferBookings(actor.clinicId);
  }

  @Get('bookings/:id')
  detail(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.lab.getBooking(actor.clinicId, id);
  }

  /** Booking from the lab's own screen (card 12.4). The same rules as the front desk. */
  @Get('tests')
  tests(@CurrentUser() actor: AuthUser) {
    return this.lab.listTests(actor.clinicId);
  }

  /** A patient's published lab bookings, to print past reports again (card 12.9). */
  @Get('patients/:id/reports')
  patientReports(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.publishedForPatient(actor.clinicId, id);
  }

  @Get('patients')
  patients(@CurrentUser() actor: AuthUser, @Query() query: LabPatientSearchQueryDto) {
    return this.lab.searchPatients(actor.clinicId, query.q ?? '').then((items) => ({ items }));
  }

  @Post('patients')
  createPatient(@CurrentUser() actor: AuthUser, @Body() dto: CreateLabPatientDto) {
    return this.lab.createPatient(actor, dto.fullName, dto.phone);
  }

  @Post('bookings/preview')
  preview(@CurrentUser() actor: AuthUser, @Body() dto: StaffLabBookingDto) {
    return this.lab.preview(actor.clinicId, dto.patientId, dto.testIds);
  }

  @Post('bookings')
  book(@CurrentUser() actor: AuthUser, @Body() dto: StaffLabBookDto) {
    return this.lab.book(
      actor,
      dto.patientId,
      dto.testIds,
      'lab',
      dto.gender,
      dto.chronicDiseaseIds ?? [],
    );
  }

  /** Records the full payment for a lab booking on the lab screen (card 12.5, D-240). */
  @Post('bookings/:id/payment')
  pay(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.lab.recordPayment(actor, id);
  }

  /** Saves one test's value (card 12.6, D-245). Locked once the booking's results are published. */
  @Put('bookings/:id/items/:itemId/result')
  saveResult(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: SaveLabResultDto,
  ) {
    return this.lab.saveResult(actor, id, itemId, dto.value, dto.flag);
  }

  /** Publishes the results of a booking, once every test has a value (card 12.6, D-245). */
  @Post('bookings/:id/publish')
  publish(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.lab.publish(actor, id);
  }

  /** The receipt of a lab booking to print (card 12.5). */
  @Get('bookings/:id/receipt')
  receipt(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.lab.receipt(actor.clinicId, id);
  }

  /** The printable results of a published booking (card 12.7). Refused until the lab publishes it. */
  @Get('bookings/:id/report.pdf')
  async report(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PdfQueryDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const bytes = await this.reports.forStaff(actor, id, query.locale);
    return pdfResponse(res, bytes, `lab-results-${id}.pdf`);
  }
}
