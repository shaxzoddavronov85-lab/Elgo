-- 2-bosqich: taksi + bildirishnomalar. schema.sql dan KEYIN Run qiling.
alter table app_settings add column taxi_base int not null default 4000 check (taxi_base >= 0), add column taxi_per_km int not null default 2500 check (taxi_per_km >= 0);
alter table drivers add column lat double precision, add column lng double precision, add column located_at timestamptz;

create type taxi_status as enum ('searching', 'accepted', 'arrived', 'completed', 'cancelled');
create table taxi_requests (
  id uuid primary key default gen_random_uuid(),
  rider_id uuid not null references profiles, driver_id uuid references profiles,
  from_text text, from_lat double precision not null, from_lng double precision not null,
  to_text text, to_lat double precision not null, to_lng double precision not null,
  category text not null default 'econom' check (category in ('econom', 'komfort', 'biznes')),
  km numeric(6,1) not null, price int not null, commission int not null default 0,
  status taxi_status not null default 'searching', created_at timestamptz not null default now()
);
create index on taxi_requests (status);
create index on taxi_requests (rider_id);
create index on taxi_requests (driver_id);
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  title text not null, body text, is_read boolean not null default false, created_at timestamptz not null default now()
);
create index on notifications (user_id, is_read);

grant select on taxi_requests, notifications to authenticated;
grant update (is_read) on notifications to authenticated;
alter table taxi_requests enable row level security;
alter table notifications enable row level security;
create policy t_sel on taxi_requests for select to authenticated using (rider_id = auth.uid() or driver_id = auth.uid() or is_admin());
create policy n_sel on notifications for select to authenticated using (user_id = auth.uid());
create policy n_upd on notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create function geo_km(a_lat double precision, a_lng double precision, b_lat double precision, b_lng double precision) returns double precision language sql immutable as
$$ select 6371 * 2 * asin(least(1, sqrt(power(sin(radians(b_lat - a_lat) / 2), 2) + cos(radians(a_lat)) * cos(radians(b_lat)) * power(sin(radians(b_lng - a_lng) / 2), 2)))) $$;

create function notify(p_user uuid, p_title text, p_body text) returns void language sql security definer set search_path = public as
$$ insert into notifications (user_id, title, body) values (p_user, p_title, p_body) $$;

-- Taksi chaqirish: masofa va narx SERVERDA hisoblanadi
create function request_taxi(p_from_text text, p_from_lat double precision, p_from_lng double precision, p_to_text text, p_to_lat double precision, p_to_lng double precision, p_category text)
returns uuid language plpgsql security definer set search_path = public as $$
declare s app_settings%rowtype; v_km numeric; v_price int; v_mult numeric; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Kirish talab qilinadi'; end if;
  if p_from_lat not between -90 and 90 or p_to_lat not between -90 and 90 or p_from_lng not between -180 and 180 or p_to_lng not between -180 and 180 then raise exception 'Manzil notoʻgʻri'; end if;
  if exists (select 1 from taxi_requests where rider_id = auth.uid() and status in ('searching', 'accepted', 'arrived')) then raise exception 'Sizda faol taksi buyurtmasi bor'; end if;
  v_mult := case p_category when 'komfort' then 1.35 when 'biznes' then 1.9 when 'econom' then 1 else null end;
  if v_mult is null then raise exception 'Tarif notoʻgʻri'; end if;
  select * into s from app_settings where id = 1;
  v_km := greatest(1, round((geo_km(p_from_lat, p_from_lng, p_to_lat, p_to_lng) * 1.3)::numeric, 1));
  v_price := (round(((s.taxi_base + s.taxi_per_km * v_km) * v_mult) / 1000) * 1000)::int;
  insert into taxi_requests (rider_id, from_text, from_lat, from_lng, to_text, to_lat, to_lng, category, km, price)
  values (auth.uid(), left(p_from_text, 200), p_from_lat, p_from_lng, left(p_to_text, 200), p_to_lat, p_to_lng, p_category, v_km, v_price) returning id into v_id;
  return v_id;
end $$;

-- Haydovchi: onlayn/oflayn va joylashuv
create function driver_set_status(p_online boolean, p_lat double precision, p_lng double precision) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_online and (p_lat is null or p_lng is null) then raise exception 'Joylashuv kerak'; end if;
  update drivers set is_online = p_online, lat = coalesce(p_lat, lat), lng = coalesce(p_lng, lng), located_at = case when p_lat is null then located_at else now() end
  where user_id = auth.uid() and status = 'approved';
  if not found then raise exception 'Haydovchi tasdiqlanmagan'; end if;
end $$;

-- Eng yaqin buyurtmalar (7 km ichida), faqat tasdiqlangan onlayn haydovchiga
create function taxi_nearby() returns table (id uuid, from_text text, from_lat double precision, from_lng double precision, to_text text, to_lat double precision, to_lng double precision, km numeric, price int, category text, dist_km numeric)
language plpgsql security definer set search_path = public as $$
declare d drivers%rowtype;
begin
  select * into d from drivers where user_id = auth.uid() and status = 'approved' and is_online and lat is not null;
  if not found then return; end if;
  if exists (select 1 from taxi_requests t where t.driver_id = auth.uid() and t.status in ('accepted', 'arrived')) then return; end if;
  return query select t.id, t.from_text, t.from_lat, t.from_lng, t.to_text, t.to_lat, t.to_lng, t.km, t.price, t.category,
      round(geo_km(d.lat, d.lng, t.from_lat, t.from_lng)::numeric, 1)
    from taxi_requests t where t.status = 'searching' and t.rider_id <> auth.uid() and geo_km(d.lat, d.lng, t.from_lat, t.from_lng) <= 7
    order by geo_km(d.lat, d.lng, t.from_lat, t.from_lng) limit 20;
end $$;

create function taxi_accept(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare t taxi_requests%rowtype;
begin
  if not exists (select 1 from drivers where user_id = auth.uid() and status = 'approved' and is_online) then raise exception 'Avval onlayn boʻling'; end if;
  if exists (select 1 from taxi_requests where driver_id = auth.uid() and status in ('accepted', 'arrived')) then raise exception 'Avval joriy safarni yakunlang'; end if;
  select * into t from taxi_requests where id = p_id and status = 'searching' for update;
  if not found then raise exception 'Buyurtmani boshqa haydovchi oldi'; end if;
  if t.rider_id = auth.uid() then raise exception 'Oʻz buyurtmangizni qabul qila olmaysiz'; end if;
  update taxi_requests set driver_id = auth.uid(), status = 'accepted' where id = p_id;
end $$;

create function taxi_set_status(p_id uuid, p_status taxi_status) returns void language plpgsql security definer set search_path = public as $$
declare t taxi_requests%rowtype; s app_settings%rowtype;
begin
  select * into t from taxi_requests where id = p_id for update;
  if not found then raise exception 'Buyurtma topilmadi'; end if;
  if t.driver_id = auth.uid() then
    if t.status = 'accepted' and p_status = 'arrived' then update taxi_requests set status = 'arrived' where id = p_id;
    elsif t.status = 'arrived' and p_status = 'completed' then
      select * into s from app_settings where id = 1;
      update taxi_requests set status = 'completed', commission = round(price * s.commission_pct / 100) where id = p_id;
    elsif t.status in ('accepted', 'arrived') and p_status = 'cancelled' then update taxi_requests set status = 'searching', driver_id = null where id = p_id;
    else raise exception 'Bu holatga oʻtib boʻlmaydi'; end if;
  elsif t.rider_id = auth.uid() then
    if p_status = 'cancelled' and t.status in ('searching', 'accepted') then update taxi_requests set status = 'cancelled' where id = p_id;
    else raise exception 'Bekor qilib boʻlmaydi'; end if;
  elsif is_admin() then update taxi_requests set status = p_status where id = p_id;
  else raise exception 'Ruxsat yoʻq'; end if;
end $$;

-- Yoʻlovchi faqat oʻz haydovchisining maʼlumotini koʻradi (guvohnoma raqamisiz)
create function taxi_driver_info(p_id uuid) returns table (full_name text, phone text, car text, plate text) language plpgsql security definer set search_path = public as $$
begin
  return query select d.full_name, d.phone, d.car, d.plate from taxi_requests t join drivers d on d.user_id = t.driver_id
    where t.id = p_id and t.rider_id = auth.uid() and t.status in ('accepted', 'arrived', 'completed');
end $$;

-- Bildirishnomalar (triggerlar)
create function trg_order_new() returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  select owner_id into o from restaurants where id = new.restaurant_id;
  if o is not null then perform notify(o, 'Yangi buyurtma', 'Restoraningizga yangi buyurtma keldi'); end if;
  return new;
end $$;
create trigger order_new after insert on orders for each row execute function trg_order_new();
create function trg_order_status() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    perform notify(new.customer_id, 'Buyurtma: ' || case new.status when 'preparing' then 'tayyorlanmoqda' when 'ready' then 'tayyor' when 'delivering' then 'yoʻlda' when 'delivered' then 'yetkazildi' when 'cancelled' then 'bekor qilindi' else new.status::text end, null);
  end if;
  return new;
end $$;
create trigger order_status after update of status on orders for each row execute function trg_order_status();
create function trg_taxi() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is not distinct from old.status then return new; end if;
  if new.status = 'accepted' then perform notify(new.rider_id, 'Haydovchi topildi', 'Haydovchi sizga qarab yoʻlga chiqdi');
  elsif new.status = 'arrived' then perform notify(new.rider_id, 'Haydovchi yetib keldi', 'Haydovchi sizni kutmoqda');
  elsif new.status = 'completed' then perform notify(new.rider_id, 'Safar yakunlandi', 'ELGO bilan yurganingiz uchun rahmat');
  elsif new.status = 'searching' and old.status in ('accepted', 'arrived') then perform notify(new.rider_id, 'Haydovchi bekor qildi', 'Yangi haydovchi qidirilmoqda');
  elsif new.status = 'cancelled' and old.driver_id is not null then perform notify(old.driver_id, 'Buyurtma bekor qilindi', 'Yoʻlovchi buyurtmani bekor qildi');
  end if;
  return new;
end $$;
create trigger taxi_notify after update of status on taxi_requests for each row execute function trg_taxi();
create function trg_driver() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and new.status in ('approved', 'rejected') then
    perform notify(new.user_id, case new.status when 'approved' then 'Haydovchi arizangiz tasdiqlandi' else 'Haydovchi arizangiz rad etildi' end, null);
  end if;
  return new;
end $$;
create trigger driver_notify after update of status on drivers for each row execute function trg_driver();

revoke execute on all functions in schema public from public, anon;
revoke execute on function notify(uuid, text, text) from authenticated;
grant execute on function request_taxi, driver_set_status, taxi_nearby, taxi_accept, taxi_set_status, taxi_driver_info to authenticated;
alter publication supabase_realtime add table taxi_requests, notifications;
