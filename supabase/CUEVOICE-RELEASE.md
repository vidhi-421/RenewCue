# CueVoice transactional release

Apply 20261214000100_cuevoice_actions.sql only after production approval. Existing Gmail schema and scheduling must be present. It adds an owner-scoped confirmation ledger and two restricted RPCs. Existing subscriptions and history are retained. Executions lock the confirmation and subscription, reject stale snapshots, and save the result in the same transaction. Creation uses existing import uniqueness. Gmail consent changes execute within the transaction.

After migration, deploy cuevoice and use the matching application checkout. This release has no hosting change. Provider calls remain gated by CUEVOICE_FREE_USAGE_VERIFIED.

Rollback by first reverting the application and Edge Function to a2bbce9. Revoke execute on public.prepare_cuevoice_action(jsonb) and public.execute_cuevoice_action(uuid) from authenticated. Retain cuevoice_actions for audit. Rollback does not undo user-approved subscription or consent changes.

Live speech tests await verified free balance and paid-overage status.

Activation checkpoint
Focused embedded PostgreSQL tests pass for creation, edits, history retention, reminder changes, Gmail preferences, replay, expiry and cross-account denial. Parallel submissions in this harness are serialized by the embedded database. Independent multi-connection race testing and current backup verification remain activation prerequisites. The production migration remains unapplied. TypeScript and production build pass. Live speech remains unverified pending billing confirmation.

Activation completed
Two independent local PostgreSQL processes passed simultaneous identical-confirmation replay and competing-update rejection. Existing encrypted application/Auth backup decrypted with matching recorded SHA256. Production objects and migration history 20261214000100 verified. Existing counts remained five users, eight subscriptions and one Gmail scan preference before disposable testing. The live CueVoice HTTP endpoint passed authenticated creation and replay using a disposable account, which was removed afterward.

Speech testing remains gated by unconfirmed current promotional credit balance and paid overage status. Full Hindi/Hinglish localization and multi-turn language understanding remain partially implemented. Audio changes prevent stale synthesis responses from overlapping playback, reject empty/oversized recordings and show playback failures.
