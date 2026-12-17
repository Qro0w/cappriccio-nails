-- 20_prices_2027.sql
-- New prices for APPOINTMENTS from January 2027 (her price-increase announcement).
-- Appointments before that keep the old prices. Bookings already made keep the price they were booked at.
-- Must match calcPrice() in src/lib/config.js. Run ONCE in the Supabase SQL Editor (safe to re-run).
--   BIAB 620 · Hard Gel Mani 690
--   Soft Gel Ext 680 / 720 / 800 · Hard Gel Ext 720 / 800 / 860
--   Fill 100 · Soft Gel removal w/ new set 120 · Foreign Soft Gel removal w/new set 250
--   (all other removals and Intensive Manicure 300 stay the same)

create or replace function public.calc_price_2027(p_service text, p_length text, p_removal text, p_intensive boolean)
returns int language sql immutable as $$
  select
    case p_service
      when 'biab'     then 620
      when 'hardgel'  then 690
      when 'softgel'  then case p_length when 'short' then 680 when 'medium' then 720 when 'long' then 800 end
      when 'hardgele' then case p_length when 'short' then 720 when 'medium' then 800 when 'long' then 860 end
    end
    + case p_removal when 'none' then 0 when 'fill' then 100 when 'soft' then 120 when 'f_soft' then 250 when 'f_hard' then 300
                     when 'hard_full' then 200 when 'biab_full' then 100 end
    + case when p_intensive then 300 else 0 end
$$;

-- New bookings for January 2027 onwards get the new price. Only the automatic price is replaced:
-- a custom price the nailtech typed in herself is left alone.
create or replace function public.apply_2027_prices() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.slot_date >= date '2027-01-01'
     and new.estimated_price is not distinct from calc_price(new.service, new.length, new.removal, coalesce(new.intensive, false)) then
    new.estimated_price := calc_price_2027(new.service, new.length, new.removal, coalesce(new.intensive, false));
  end if;
  return new;
end $$;
drop trigger if exists bookings_prices_2027 on public.bookings;
create trigger bookings_prices_2027 before insert on public.bookings
  for each row execute function public.apply_2027_prices();
