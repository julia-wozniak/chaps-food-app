CREATE TABLE public.daily_journals (
 owner_id uuid NOT NULL,
 day date NOT NULL,
 state jsonb NOT NULL DEFAULT '{}'::jsonb,
 targets jsonb NOT NULL DEFAULT '{}'::jsonb,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (owner_id, day)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.daily_journals TO authenticated;
GRANT ALL ON public.daily_journals TO service_role;
ALTER TABLE public.daily_journals ENABLE ROW LEVEL SECURITY;
CREATE POLICY journal_read ON public.daily_journals FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
CREATE POLICY journal_insert ON public.daily_journals FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY journal_update ON public.daily_journals FOR UPDATE TO authenticated USING (owner_id = (SELECT auth.uid())) WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY journal_delete ON public.daily_journals FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));