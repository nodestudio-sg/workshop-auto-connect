# TEST WORKSHOP email accounts and saved booking details

## Scope

- Main only; no new draft and no public publish.
- TEST WORKSHOP remains mapped to the original Workshop `get-public-booking-config` API as `test-workshop-booking-demo`.
- Customer, vehicle, live service and Singapore time reach the existing Review screen.
- Appointment submission, booking OTPs and outbound booking messages remain disabled.
- SG Car Services keeps its existing mobile/email-password sign-in, connected Workshop view and explicit existing customer-app request menu.

## Account and data boundary

- `supabase.auth.signInWithOtp()` sends a one-time email link through Cloud Auth. Its `emailRedirectTo` is the current origin plus `/test-workshop-booking-demo`; n8n and WhatsApp OTP are not called.
- The root auth listener handles only `SIGNED_IN`, `SIGNED_OUT` and `USER_UPDATED`. Sign-out cancels and clears cached queries before navigation.
- The profile query revalidates the user with Cloud Auth and requires a confirmed email before reading customer rows.
- `save_test_workshop_profile` reads the verified email from the signed-in Cloud Auth user. The browser cannot choose a different profile email.
- The operation creates or updates only the caller's TEST WORKSHOP customer row and selected/new vehicle. A mobile or plate already belonging to another test customer raises an error and never links the records.
- Existing customer, vehicle, booking and job RLS policies use the signed-in user ID. A matching mobile or plate is not an access condition.
- The general `update_my_profile` operation rejects TEST WORKSHOP so it cannot replace the verified email. SG Car Services profile editing is unchanged.

## Redirect and email configuration checked

Cloud Auth's Site URL was `https://workshop-auto-connect.lovable.app`. The allowed redirect list already included:

- the editor preview wildcard for this project;
- `https://workshop-auto-connect.lovable.app/**`;
- `https://booking.nodeworkshop.app/**`.

No redirect changes are required for those hosts. A localhost redirect is not configured; local checks used the supported test-account session helper. The real email-link check used the editor preview redirect.

Email/password authentication was already enabled. No auto-confirm setting was changed. The built-in auth sender is sufficient for one-time links; a custom sender domain is optional branding/deliverability work, not a requirement for this flow.

## Verification evidence

Real authentication and saved data:

- A confirmed test user saved `Test Customer One`, mobile `91234567` and plate `SBA1234A` through the UI.
- A fresh signed-in iPad context prefilled those details; adding `SBA1235B` created a second owner-scoped vehicle and carried it to Review.
- After real sign-out, the same test user was signed back in with a newly issued real test-account session; the same name, mobile and both vehicles were visible. This persistence check did not use a clicked email link.
- A second confirmed test user attempting the first user's mobile received `MOBILE_IN_USE`; attempting its plate received `PLATE_IN_USE`. With unique details, its RLS reads returned only its own customer and vehicle and no first-account bookings or jobs.
- SG Car Services' connected General Servicing review and original Minor 'A' Servicing request menu were exercised on phone and iPad with the seeded signed-in customer. Nothing was submitted.
- The user requested a real one-time link at `Yexunang@gmail.com`, opened it on the editor preview and confirmed the verified-email signed-in view. This last step is user-confirmed rather than an automated inbox screenshot.

Live connection and UI:

- General servicing, 60 minutes, Quote on request and Singapore availability came from the original Workshop API.
- Review displayed the verified email, name, mobile, selected plate, service and time, with `Not confirmed` and disabled submission.
- Phone and iPad screenshots use the local app with real Cloud Auth/database data and live Workshop reads. No mock services, slots or customer rows were used.
- Browser checks observed no booking creation, WhatsApp, n8n or booking OTP requests and no runtime page errors.

Automated checks:

- `bun test src/lib/workshop-booking.test.ts src/lib/test-workshop-account.test.ts`: 12 passed.
- `oj typecheck -b --noEmit`: passed.
- Preview build log: latest entry `build OK`.

## Deliberate gaps

- No Workshop appointment was created and no booking reference was generated.
- No booking/confirmation WhatsApp or n8n message was enabled or sent.
- Email inbox delivery was confirmed by the user; the mailbox itself was not accessed or screenshotted.
- The synthetic test customer rows created for the checks were removed after evidence capture; the TEST WORKSHOP schema and verified-email rules remain.
