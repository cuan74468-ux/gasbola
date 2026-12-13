-- Drop only the two added indexes. No row or balance changes.
BEGIN;
SET LOCAL lock_timeout='5s';
DROP INDEX gasbola_private.ai_media_one_open_scope_idx;
DROP INDEX gasbola_private.ai_text_one_open_scope_idx;
COMMIT;
