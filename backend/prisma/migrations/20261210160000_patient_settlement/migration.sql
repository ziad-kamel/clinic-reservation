-- Patient settlement: paying a patient the money left over for them, such as a balance or an overpayment (card 14.9,
-- D-271). A new money out category. The reason stays optional, like the other reasons. Doctor paychecks are unchanged.
ALTER TABLE public.money_entries DROP CONSTRAINT money_entries_category_check;
ALTER TABLE public.money_entries ADD CONSTRAINT money_entries_category_check CHECK (
  (direction = 'in' AND category IN ('other_income'))
  OR (direction = 'out' AND category IN (
    'doctor_paycheck', 'clinic_essentials', 'utilities', 'rent', 'staff_salary_or_advance',
    'medicine_supplies', 'lab_supplies', 'equipment_repair', 'refund_to_patient', 'patient_settlement',
    'taxes_insurance_licences', 'other'
  ))
);
