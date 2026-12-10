-- Re-audit of already-published articles (content-pipeline action 'audit').
-- New decision values; the table, its RLS (enabled, no policies) and the
-- existing values are unchanged.
alter table public.article_quality_checks drop constraint if exists article_quality_checks_decision_check;
alter table public.article_quality_checks add constraint article_quality_checks_decision_check
  check (decision = any (array[
    'published', 'revised', 'auto_rejected', 'held', 'approved', 'rejected',
    'audit_clean', 'audit_fixed', 'audit_partial', 'audit_error'
  ]));
create index if not exists article_quality_checks_audit_idx
  on public.article_quality_checks (article_id, created_at desc)
  where decision like 'audit_%';
