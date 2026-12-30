export interface Sample {
  id: string;
  name: string;
  text: string;
}

// All three texts are invented. No real shop, team or quote.
export const SAMPLES: readonly Sample[] = [
  {
    id: 'policy',
    name: 'Shop policy',
    text:
      'Orders placed before 2 pm ship the same day. Returns must arrive within 30 days. ' +
      'Sale items are not refundable. We will answer every message by Tuesday. ' +
      'Delivery takes at least 3 working days and costs £4.95. ' +
      'Gift cards can be used in all stores. Repairs include parts. ' +
      'The minimum order is £20. Large items must be collected. ' +
      'Refunds are paid within 5 days.',
  },
  {
    id: 'meeting',
    name: 'Meeting summary',
    text:
      'The new booking page goes live on Thursday. The budget for the launch is $4,200. ' +
      'Nora will send the final text before Tuesday. Tom must check every price on the page. ' +
      'The old page will stay online for 14 days. Customers can book by phone until March 20. ' +
      'The test with 25 customers starts on Monday. Elena will not change the logo this month. ' +
      'Support needs at least 2 people on the first day. The next meeting is on April 6.',
  },
  {
    id: 'quote',
    name: 'Service quote',
    text:
      'The full price for the website is £2,400. A deposit of 40% is due before work starts. ' +
      'The price includes 6 pages and a contact form. You can ask for 2 rounds of changes. ' +
      'Each extra page costs £150. Hosting is not included in the price. ' +
      'The first draft will be ready on March 14. All photos must come from you. ' +
      'The balance is due within 14 days of launch. ' +
      'Support costs £45 per month after the first 30 days.',
  },
];
