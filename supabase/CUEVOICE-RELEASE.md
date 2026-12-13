# CueVoice transactional release

Apply 20261214000100_cuevoice_actions.sql only after production approval. Existing Gmail schema and scheduling must be present. It adds an owner-scoped confirmation ledger and two restricted RPCs. Existing subscriptions and history are retained. Executions lock the confirmation and subscription, reject stale snapshots, and save the result in the same transaction. Creation uses existing import uniqueness. Gmail consent changes execute within the transaction.

After migration, deploy cuevoice and use the matching application checkout. This release has no hosting change. Provider calls remain gated by CUEVOICE_FREE_USAGE_VERIFIED.

Rollback by first reverting the application and Edge Function to a2bbce9. Revoke execute on public.prepare_cuevoice_action(jsonb) and public.execute_cuevoice_action(uuid) from authenticated. Retain cuevoice_actions for audit. Rollback does not undo user-approved subscription or consent changes.

Live speech tests await verified free balance and paid-overage status.
