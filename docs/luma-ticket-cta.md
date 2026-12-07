# Luma event link

After the 2026 conference, the header, homepage and programme-day pages use the shared “See event” button with a minimum height of 44 px. It opens the original Luma event in a new tab once browser-side attribution is ready.

It forwards campaign attribution parameters to Luma:

- `utm_source`
- `utm_medium`
- `utm_campaign`
- `utm_content`
- `utm_term`

When a visitor arrives with UTM parameters, the button stores them in `sessionStorage` under `tbc-conference-attribution-v1` so they remain available if the visitor navigates before clicking the event button. If no UTM source is present, the button sends `utm_source=direct`.

On click, the button sends a Plausible `Event Link Click` event. `app/layout.tsx` initializes Plausible's queue before the analytics script loads, so early clicks are queued instead of dropped. The button also sends Meta Pixel `ViewContent` when the Meta Pixel has been loaded after marketing/advertising consent.
