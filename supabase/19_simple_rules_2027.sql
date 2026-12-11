-- 19_simple_rules_2027.sql
-- From January 2027 the Scheduling-sheet rules (service/tier/removal per time) no longer apply.
-- New "simple" rule: ONLY 1:00 PM slots can't have any removal (fills count as removals);
-- every other time she opens can take any service, tier and removal.
-- December 2026 keeps the sheet rules. Run ONCE in the Supabase SQL Editor (safe to re-run).

-- 1. allow the new rule name
do $$ declare c text; begin
  for c in select conname from pg_constraint
           where conrelid = 'public.schedule_months'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%ruleset%'
  loop execute format('alter table public.schedule_months drop constraint %I', c); end loop;
end $$;
alter table public.schedule_months add constraint schedule_months_ruleset_check
  check (ruleset in ('sheet', 'nov_test', 'simple'));
alter table public.schedule_months alter column ruleset set default 'simple';

-- 2. January 2027 onwards uses the simple rule (including months already set up)
update public.schedule_months set ruleset = 'simple' where month >= '2027-01-01';

-- 3. the rule itself
create or replace function public.slot_allowed(p_date date, p_time time, p_service text, p_tier int, p_removal text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_any boolean; v_rules text;
begin
  if not removal_ok(p_service, p_removal) then return false; end if;
  select allow_any into v_any from schedule_days where day = p_date;
  if coalesce(v_any, false) then return true; end if;
  select ruleset into v_rules from schedule_months where month = month_start(p_date);
  v_rules := coalesce(v_rules, case when p_date >= '2027-01-01' then 'simple' else 'sheet' end);
  if v_rules = 'simple' then
    return p_time <> '13:00' or p_removal = 'none';            -- 1 PM: no removals of any kind
  end if;
  if v_rules = 'nov_test' then
    return (p_time <> '13:00' or p_removal = 'none')
       and (p_removal not in ('f_hard','hard_full')
            or p_time = (select max(s.slot_time) from schedule_slots s where s.slot_date = p_date and s.is_open));
  end if;
  return exists (select 1 from slot_rules r
                 where r.service = p_service and r.tier = p_tier
                   and r.removal = p_removal and r.slot_time = p_time);
end $$;

-- Check: December should still say sheet, 2027 months simple
select month, ruleset from public.schedule_months order by month;
