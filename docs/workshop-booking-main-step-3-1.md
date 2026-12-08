# Step 3.1 — original Workshop reads in the normal customer booking flow

Implemented directly on Booking App Main on 8 December 2026. No new draft, backend deployment or public publishing.

## Connection and tenant mapping

- Server-side `POST https://nasjrfjmcfxartivenfw.supabase.co/functions/v1/get-public-booking-config`.
- `/sgcarservices` sends `public_booking_slug: "sg-car-services"` and requires the response to identify `SG CAR SERVICES`.
- `/test-workshop-booking-demo` sends `public_booking_slug: "test-workshop-booking-demo"` and requires `TEST WORKSHOP`.
- Only those two customer routes can call the adapter. Responses must be enabled, use `Asia/Singapore`, and require manual confirmation.
- No sample response, automatic local fallback, appointment creation, OTP or messaging endpoint is connected.

## Customer flow

- The normal `/$slug/book` route presents live Workshop services, dates and positive-capacity arrival times, then a review screen.
- TEST WORKSHOP is linked from the app's regular workshop navigation and has a read-only entry screen instead of customer sign-in.
- TEST WORKSHOP never enters the existing customer-app request menu, including with `?source=local`; its review submission button is disabled.
- SG Car Services retains its existing customer authentication, vehicle, booking history and request features. Its previous database-backed request menu remains explicitly available at `/sgcarservices/book?source=local`.
- Workshop service IDs currently have no verified mapping to the Booking App's service IDs. Therefore Workshop selections are not submitted to the Booking App, and no appointment-write integration was added in this step.

## Live API evidence

Read-only checks returned HTTP 200 for both mappings:

- SG CAR SERVICES: five services, including General Servicing at 120 minutes and Quote on request; 52 available dates at capture time.
- TEST WORKSHOP: General servicing, 60 minutes, Quote on request; 22 available dates at capture time.
- Both responses declared manual confirmation and Asia/Singapore.

## Verification

- Seven focused tests passed for slug mapping, wrong-workshop rejection, Singapore/manual-confirmation requirements, capacity filtering, review eligibility, TEST WORKSHOP write isolation and Workshop price/date formatting.
- Project type check passed; latest automatic build passed.
- Chromium phone (390 × 844) and iPad (834 × 1112) flows passed for both workshops.
- SG Car Services used an existing test customer with email/password sign-in; no OTP was requested.
- TEST WORKSHOP made no Booking App data requests and no appointment, OTP, customer-linking or messaging requests.
- No horizontal overflow or browser runtime errors were observed. These are browser viewport checks, not physical-device tests.

## Remaining gap

Creating a Workshop appointment and matching its booking reference in both apps remains intentionally unimplemented. A later step needs an approved write contract, a safe test customer/workshop, idempotency verification and suppression of outbound messages before it can be tested.
