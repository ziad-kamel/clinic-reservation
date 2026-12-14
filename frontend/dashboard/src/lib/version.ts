// Version 1.1 switch (D-274, D-286). true hides the doctor and lab dashboards in this version:
// their menu entries and home tiles are removed and their pages refuse the role. The code, the
// database tables and the permissions stay, so set this to false to bring them back.
// Later 1.1 cards (payment, patient clinical parts) use this same switch.
export const HIDE_1_1_FEATURES = true;
