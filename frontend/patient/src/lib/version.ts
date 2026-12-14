// Version 1.1 switch for the patient app (D-274, D-277, D-286). true hides the medical history,
// prescriptions and lab results: their menu links are removed and their pages return not found.
// The code and the API stay, so set this to false to bring them back.
// This must match HIDE_1_1_FEATURES in frontend/dashboard/src/lib/version.ts.
export const HIDE_1_1_FEATURES = true;
