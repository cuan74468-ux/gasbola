-- Isolated CI fixture only, mirrors the live helper semantics inspected 2026-12-11.
-- This is a metadata/RLS test, not actual Storage HTTP or file-byte validation.
RESET ROLE;
CREATE OR REPLACE FUNCTION storage.operation() RETURNS text LANGUAGE plpgsql STABLE AS $body$
BEGIN RETURN current_setting('storage.operation', true); END;
$body$;
CREATE OR REPLACE FUNCTION storage.allow_any_operation(expected_operations text[]) RETURNS boolean LANGUAGE sql STABLE AS $body$
 WITH current_operation AS (SELECT storage.operation() AS raw_operation),
 normalized AS (SELECT CASE WHEN raw_operation LIKE 'storage.%' THEN substr(raw_operation,9) ELSE raw_operation END AS current_operation FROM current_operation)
 SELECT EXISTS (SELECT 1 FROM normalized n CROSS JOIN LATERAL unnest(expected_operations) AS expected_operation
 WHERE expected_operation IS NOT NULL AND expected_operation<>'' AND n.current_operation=CASE WHEN expected_operation LIKE 'storage.%' THEN substr(expected_operation,9) ELSE expected_operation END);
$body$;
