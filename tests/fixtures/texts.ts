import { SAMPLES } from '../../src/samples.ts';

// Everything here is invented.

/** One place to change (the 30). Everything else must be left alone. */
export const TRICKY =
  'Call +44 20 7946 0958 or (212) 555-0147, or write to help.4you@example.com. ' +
  'Read https://example.com/all/before/30-days?id=77 and www.example.org/2. ' +
  'The app is at version 2.4.1, and v3 needs Node 24. Doors open at 9:30 am and close at 17:45. ' +
  'Quote code SKU-4471 or B2B99 for order #20817, invoice 5521 and the 1st prize. ' +
  'Built on 2027-01-10 and checked on 11/01/2027, open 24/7. ' +
  'Parcels arrive within 30 days.';

export const EMAIL =
  'Hi Sam,\n\nThank you for your order. Your table will arrive on Friday, March 12. ' +
  'The driver can call you 20 minutes before delivery. Someone must be at home to sign. ' +
  'The total is $1,850.00 and the deposit of 25% is already paid.\n\n' +
  'You can change the date until Wednesday. We do not deliver on Sunday. ' +
  'All chairs include a cover. The cover is not waterproof.\n' +
  'Please send a photo of the stairs within 3 days.\n\nThanks,\nMia';

export const PRODUCT =
  'The lamp uses 9 watts and lasts for 15,000 hours. It weighs 1.8 kg. ' +
  'The warranty is valid for 24 months. The lamp should be cleaned with a dry cloth. ' +
  'It does not work with a dimmer. The bulb can be replaced. ' +
  'The set includes 2 screws and a wall plate. Use a maximum of 40 watts. ' +
  'Always turn off the power first. The price is €79 and includes tax. ' +
  'More than 60% of the body is recycled metal. The switch is not included.';

export const RENTAL =
  'The rent is £950 and is due on the 1st of each month. The deposit is refundable. ' +
  'The tenant must give at least 2 months of notice. Pets are not allowed. ' +
  'The landlord will repair the boiler within 48 hours. The monthly fee includes water. ' +
  'The tenant can paint the walls. The lease starts on September 30, 2027. ' +
  'All windows must be closed before a storm. Visitors may stay for 14 days. ' +
  "The garden isn't shared. Rent increases are capped at 5%.";

export const REPORT =
  'Website visits increased from 12,400 to 15,100 in October. Sales increased by 8%. ' +
  'An 11% rise came from email. The ads cost $640 and brought 32 orders. ' +
  'The average order was $58.20. Mobile visitors spend less than 2 minutes on a page. ' +
  'The team should test a shorter form. The cost per order did not change. ' +
  'We will stop the weekend ads on Monday. 3 out of 10 visitors return within 7 days. ' +
  'The report covers January to March.';

export const BOOKING =
  'Check-in starts at 3 pm and check-out is before 11 am. Breakfast is served from 7 to 10. ' +
  'Children under 12 stay for free. Guests can cancel up to 48 hours before arrival. ' +
  'The pool is open from Monday to Friday. Smoking is not allowed in the rooms. ' +
  'The city tax is €2.50 per night. Parking costs €18 a day. ' +
  'Late guests must call the desk. The desk never closes. The hotel has 64 rooms. ' +
  'All guests need an ID card. The deposit is returned within 10 days.';

export const POLICY_AI =
  'Employees may work from home 2 days a week. Expenses over $75 need a receipt. ' +
  'Claims must be sent by the 5th. Managers will approve claims within 10 working days. ' +
  'Travel is booked through the office and is not paid in cash. ' +
  'The company does not cover parking fines. New staff can take leave after 90 days. ' +
  'Unused leave expires on December 31. Laptops should be locked at all times. ' +
  'The yearly review is in May. Some meetings are recorded.';

export const EDGE: readonly string[] = [
  '',
  'A heading only',
  'Two rules:\r\n\r\n- Pay within 14 days.\r\n- Returns are not free.\r\n1. Bring 2 forms.\r\n2. Wait until Monday.',
  'Item\tPrice\tDays\nDesk\t£120.00\t14\nChair\t£45.50\t7\nLamp\t£19\t3',
  '🎉 Sale ends on Friday! 🎉 Save 20% on all lamps 💡. You must use the code by May 5.',
  'Pay within 30 days. Pay within 30 days.',
  '<b>Pay within 30 days.</b> <script>alert(1)</script> Refunds are not paid. <img src=x onerror=alert(2)>',
  'Prices: $1,850.00, £4.95, 5%, 1st, 1999, 2027 and March 14, 2027. Also 100% and 0.5%.',
  'The U.S. office opens on Monday. Dr. Hill must sign. Pay approx. 30 days later, e.g. by card.',
  'Leap day is February 29, 2028. The month ends on January 31. It also ends on April 30.',
  'must must not not will can cannot all some before after always never at least at most',
];

export const REALISTIC: Readonly<Record<string, string>> = {
  ...Object.fromEntries(SAMPLES.map((s) => [s.id, s.text])),
  email: EMAIL,
  product: PRODUCT,
  rental: RENTAL,
  report: REPORT,
  booking: BOOKING,
  staffPolicy: POLICY_AI,
};

export const ALL_TEXTS: readonly string[] = [
  ...Object.values(REALISTIC),
  TRICKY,
  ...EDGE,
];
