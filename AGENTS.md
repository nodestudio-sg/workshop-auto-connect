<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Use the "Premium minimal mobile" visual system: Inter for all text, light neutral background, white cards with soft layered shadows, large radii (rounded-2xl/3xl), rounded-full pills, and the workshop brand colour for filled buttons, the header band, and key highlights.
- Original Workshop booking reads use the server-side configuration adapter with explicit customer-route mappings and response identity checks; never silently fall back to local or sample services, and keep TEST WORKSHOP read-only.
- TEST WORKSHOP customer details use Cloud Auth's verified email and the owner-scoped `save_test_workshop_profile` operation; never link records by mobile or plate, and keep appointment submission disabled.
- TEST WORKSHOP booking submission goes through `submitTestWorkshopBooking` (server-side, verified-email profile only, per-selection idempotency key) and is gated by `canSubmitWorkshopBooking` to the editor preview/localhost; why: real Workshop writes must stay out of published hosts and other workshops.
