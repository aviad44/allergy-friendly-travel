-- Keep a hotel's direct Booking.com page link (2026-12-28).
--
-- scripts/booking-hotel-links.mjs replaces Booking *search* links with the
-- hotel's own page (https://www.booking.com/hotel/<cc>/<slug>.html). But
-- content-pipeline, discover-city and hotel-search upsert hotels by slug and
-- always send a fresh search link, which would quietly put the search back the
-- next time a guide finds the same hotel. This trigger keeps the stored hotel
-- page when an update would swap it for a search link. Any other change to
-- booking_url (another hotel page, clearing it by hand) still goes through.
--
-- Apply before the first `apply` run of the "Booking hotel links" workflow.

create or replace function public.keep_booking_hotel_page()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.booking_url like 'https://www.booking.com/hotel/%'
     and new.booking_url like 'https://www.booking.com/searchresults%' then
    new.booking_url := old.booking_url;
  end if;
  return new;
end;
$$;

drop trigger if exists keep_booking_hotel_page on public.hotels;
create trigger keep_booking_hotel_page
  before update of booking_url on public.hotels
  for each row execute function public.keep_booking_hotel_page();
