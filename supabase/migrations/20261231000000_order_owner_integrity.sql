-- ===========================================================================
-- Order ownership integrity
--
-- Every order is owned by exactly one authenticated customer. The Edge
-- Functions that create orders (stripe-checkout, wise-checkout,
-- crypto-checkout, application-ensure) take the owner id from the verified JWT
-- and write it to user_id; this migration makes that invariant explicit in the
-- database and re-states the read rule that enforces it.
--
-- What this migration does:
--   1. Re-creates the owner-only SELECT policies (idempotent, same predicates
--      that are live today), so the "customers see only their own rows" rule
--      cannot be silently dropped by a later edit.
--   2. Adds a NOT VALID CHECK on services.user_id — the only order-like table
--      whose user_id was still nullable. NOT VALID keeps every existing row
--      (none has a null owner today) while rejecting future rows that carry no
--      customer.
--   3. Leaves write access to the service role: there is no client
--      INSERT/UPDATE/DELETE policy on any of these tables.
--
-- Nothing is deleted and no existing row is modified.
--
-- Audit query (run before and after; both must return 0):
--   select 'pending_payments', count(*) from public.pending_payments where user_id is null
--   union all select 'payments', count(*) from public.payments where user_id is null
--   union all select 'applications', count(*) from public.applications where user_id is null
--   union all select 'services', count(*) from public.services where user_id is null;
-- ===========================================================================

-- 1. Owner-only reads ------------------------------------------------------

ALTER TABLE public.pending_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pending_payments_owner_select ON public.pending_payments;
CREATE POLICY pending_payments_owner_select ON public.pending_payments
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND archived_at IS NULL);

DROP POLICY IF EXISTS payments_owner_select ON public.payments;
CREATE POLICY payments_owner_select ON public.payments
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS applications_owner_select ON public.applications;
CREATE POLICY applications_owner_select ON public.applications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS services_owner_select ON public.services;
CREATE POLICY services_owner_select ON public.services
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND archived_at IS NULL);

-- 2. Every new order carries an owner --------------------------------------
-- NOT VALID: existing rows are not scanned (there are none without an owner),
-- every future INSERT/UPDATE is checked.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'services_user_id_required'
      AND conrelid = 'public.services'::regclass
  ) THEN
    ALTER TABLE public.services
      ADD CONSTRAINT services_user_id_required CHECK (user_id IS NOT NULL) NOT VALID;
  END IF;
END
$$;
