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

- PDF recipe import uses authenticated TanStack server functions and the AI Gateway SDK Responses surface with inline PDF input; this avoids a separate parser charge for this scope.
- Recipe extraction results are owner-scoped JSON documents in Lovable Cloud, with editable review before approval; original PDFs stay temporary in the browser rather than being retained by the app.
- Paid imports are deduplicated by owner and file hash before inference; uncertain outcomes are not automatically replayed to avoid duplicate charges.
- Approved recipe JSON is synchronized to an owner-scoped collection by an invoker database trigger in the approval transaction; this prevents partial saves and duplicate entries on repeated approval.
- Root owns the auth subscription and shares identity with import and collection views; collection query keys include the owner and are cleared on sign-out to prevent stale private results.
- Unit tests use a separate Vitest configuration without the server-function transform so handler mocks test application logic rather than generated RPC stubs.
- Recipe photos use authenticated on-demand Fal.ai FLUX Schnell calls with server-only FAL_KEY and durable owner-scoped jobs; a fetch-based server helper makes one inference request without retries, and unresolved jobs block replay to avoid duplicate charges.
- Photo associations use a hash of recipe name, ingredients and preparation rather than array position; edits and deletions cannot attach an old image to a different dish.
- Store private photo object paths and create signed URLs in the authenticated browser; expiring links never become persistent recipe data.
- Account settings live in owner-scoped profiles with an auth signup trigger; browser queries use RLS and profile settings sync to the existing store so all meal views share the account targets.
- DailyJournalSync saves owner-scoped daily logs with per-day target snapshots; local account storage is separate from guest storage, and remote days take precedence on initial load to prevent importing guest data.
- Root remains the only auth subscriber and records recovery events for the public password-reset screen; every sign-out cancels and clears private queries before navigating to account sign-in.
- Google uses the managed Lovable OAuth helper with a public same-origin account callback; keep email login available and never manually copy or merge account data between identities.
- Presentation uses semantic feedback tokens and the shared FodmapPortion for portion thresholds; this keeps risk styling consistent without changing classification logic.
- AppShell owns the primary landmark and optional wide planning layout; shared buttons provide accessible focus and touch sizing across screens.
- LanguageProvider owns device-local interface language and an explicit translation dictionary; preserve original recipe/PDF content and never translate stored user data.
- ReminderProvider provides opt-in device-local Notifications while the app is open; never claim background push delivery without a messaging integration.
