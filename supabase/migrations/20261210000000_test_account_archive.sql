-- ============================================================================
-- Test-account archive
--
-- The dashboard must hide test/archived records without deleting financial
-- history. This migration adds an explicit archive marker to every table the
-- customer dashboard reads, excludes archived rows from customer-facing RLS,
-- and lets operators keep reading them (operator policies and the service role
-- are unchanged).
--
-- Archive is additive: no row is deleted, no payment/audit history is removed.
-- A record is only eligible when the existing schema proves it is test data:
--   * pending_payments.metadata->>'is_test' = 'true'
--   * services.is_test = true
--   * plan_activations.source = 'test' or linked to a test payment
--   * account_activations linked to a test payment
-- ============================================================================

ALTER TABLE public.pending_payments
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archive_reason text;

ALTER TABLE public.plan_activations
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archive_reason text;

ALTER TABLE public.account_activations
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archive_reason text;

ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archive_reason text;

CREATE INDEX IF NOT EXISTS pending_payments_active_user_idx
  ON public.pending_payments (user_id, created_at DESC)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS plan_activations_active_user_idx
  ON public.plan_activations (user_id, created_at DESC)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS account_activations_active_user_idx
  ON public.account_activations (user_id, created_at DESC)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS services_active_user_idx
  ON public.services (user_id, created_at DESC)
  WHERE archived_at IS NULL;

-- ---------------------------------------------------------------------------
-- Customer-facing RLS: archived rows are invisible. Operators keep their
-- existing SELECT policies and the service role bypasses RLS.
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS pending_payments_owner_select ON public.pending_payments;
CREATE POLICY pending_payments_owner_select ON public.pending_payments
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND archived_at IS NULL);

DROP POLICY IF EXISTS plan_activations_owner_select ON public.plan_activations;
CREATE POLICY plan_activations_owner_select ON public.plan_activations
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND archived_at IS NULL);

DROP POLICY IF EXISTS account_activations_owner_select ON public.account_activations;
CREATE POLICY account_activations_owner_select ON public.account_activations
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND archived_at IS NULL);

DROP POLICY IF EXISTS services_owner_select ON public.services;
CREATE POLICY services_owner_select ON public.services
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND archived_at IS NULL);

-- ---------------------------------------------------------------------------
-- payment_audit_log accepts archive events for every archived table.
-- Widen whichever CHECK shape exists in this environment.
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'payment_audit_log_table_repair_check'
  ) THEN
    ALTER TABLE public.payment_audit_log
      DROP CONSTRAINT payment_audit_log_table_repair_check;
    ALTER TABLE public.payment_audit_log
      ADD CONSTRAINT payment_audit_log_table_repair_check
      CHECK (payment_table IN (
        'pending_payments','applications','payments','account_activations','plan_activations','services'
      ));
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'payment_audit_log_payment_table_check'
  ) THEN
    ALTER TABLE public.payment_audit_log
      DROP CONSTRAINT payment_audit_log_payment_table_check;
    ALTER TABLE public.payment_audit_log
      ADD CONSTRAINT payment_audit_log_payment_table_check
      CHECK (payment_table IN (
        'pending_payments','applications','payments','account_activations','plan_activations','services'
      ));
  END IF;
END $$;
