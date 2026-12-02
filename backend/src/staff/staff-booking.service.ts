import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AppointmentsService } from '../appointments/appointments.service';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { normalizeEgyptianMobile } from '../auth/phone';
import { hashPassword } from '../auth/password';
import { PrismaService } from '../prisma/prisma.service';
import type { CreatePatientDto, StaffBookAppointmentDto } from './dto/staff-booking.dto';

/** The number as a patient writes it, 01XXXXXXXXX, from the stored +20 form. */
function localMobile(phone: string): string {
  return `0${phone.slice(3)}`;
}

/**
 * The front desk books visits and adds patients (card 10.7, D-205, D-206, D-212).
 * A visit booked at the desk is confirmed at once. A new patient gets their phone number as the first
 * password and must change it on first sign-in.
 */
@Injectable()
export class StaffBookingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly appointments: AppointmentsService,
  ) {}

  async createPatient(actor: AuthUser, dto: CreatePatientDto) {
    const phone = normalizeEgyptianMobile(dto.phone);
    if (!phone) {
      throw new BadRequestException('Enter a valid Egyptian mobile number.');
    }
    const defaultType = await this.prisma.patientType.findFirst({
      where: { clinicId: actor.clinicId, code: 'normal' },
      select: { id: true },
    });
    if (!defaultType) {
      throw new NotFoundException('The default patient type is missing for this clinic.');
    }
    const taken = await this.prisma.patient.findUnique({
      where: { clinicId_phone: { clinicId: actor.clinicId, phone } },
      select: { id: true },
    });
    if (taken) {
      throw new ConflictException('A patient with this phone number already exists.');
    }

    let patient: { id: string; fullName: string; phone: string };
    try {
      patient = await this.prisma.patient.create({
        data: {
          clinicId: actor.clinicId,
          patientTypeId: defaultType.id,
          phone,
          fullName: dto.fullName.trim(),
          consentWhatsapp: false,
          // The phone number is the first password. The patient changes it on first sign-in.
          passwordHash: await hashPassword(localMobile(phone)),
          mustChangePassword: true,
        },
        select: { id: true, fullName: true, phone: true },
      });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException('A patient with this phone number already exists.');
      }
      throw err;
    }
    await this.audit.record(actor, 'create', 'patients', patient.id);
    return patient;
  }

  book(actor: AuthUser, dto: StaffBookAppointmentDto) {
    return this.appointments.bookFor(actor, dto.patientId, dto, 'confirmed');
  }
}
