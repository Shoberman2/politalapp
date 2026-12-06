-- A member's vote keeps the bill_id it was first loaded with (votes are
-- insert-only), while its roll call can pick up the bill on a later run.
-- On 2026-12-06, 42 House roll calls (16,929 votes) named a bill that their
-- votes did not, and no vote disagreed with its roll call.
--
-- Copy each roll call's bill onto its votes that have none. Never overwrites
-- a vote's own bill, and a re-run changes nothing. etl/load.ts
-- (fillVoteBillIds) keeps the two in step from here on.
UPDATE public.votes v
SET bill_id = rc.bill_id
FROM public.roll_calls rc
WHERE v.roll_call_id = rc.id
  AND v.bill_id IS NULL
  AND rc.bill_id IS NOT NULL;
