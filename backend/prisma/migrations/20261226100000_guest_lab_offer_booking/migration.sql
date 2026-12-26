-- A guest can book a lab offer from the offer card, with a name, phone and gender (D-353, ziad 26 Dec). The booking is
-- kept on the offer booking table and shows on the staff Other bookings page. It is not a lab booking yet.
ALTER TABLE public.offer_bookings ADD COLUMN gender TEXT;
ALTER TABLE public.offer_bookings ADD CONSTRAINT offer_bookings_gender_check CHECK (gender IS NULL OR gender IN ('male', 'female'));

CREATE TABLE public.offer_booking_lab_tests (
    id UUID NOT NULL DEFAULT gen_random_uuid(),
    clinic_id UUID NOT NULL,
    offer_booking_id UUID NOT NULL,
    lab_test_id UUID NOT NULL,
    name_ar TEXT NOT NULL,
    name_en TEXT NOT NULL,
    normal_price NUMERIC(10, 2) NOT NULL,
    final_price NUMERIC(10, 2) NOT NULL,
    created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT offer_booking_lab_tests_pkey PRIMARY KEY (id),
    CONSTRAINT offer_booking_lab_tests_final_price_check CHECK (final_price >= 0),
    CONSTRAINT offer_booking_lab_tests_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT offer_booking_lab_tests_offer_booking_id_fkey FOREIGN KEY (offer_booking_id) REFERENCES offer_bookings(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT offer_booking_lab_tests_lab_test_id_fkey FOREIGN KEY (lab_test_id) REFERENCES lab_tests(id) ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX offer_booking_lab_tests_offer_booking_id_idx ON public.offer_booking_lab_tests (offer_booking_id);

ALTER TABLE public.offer_booking_lab_tests ENABLE ROW LEVEL SECURITY;
