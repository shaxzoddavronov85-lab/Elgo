-- ELGO baza sxemasi. Supabase -> SQL Editor ga toʻliq qoʻyib, Run bosing.
create extension if not exists pgcrypto;

create type user_role as enum ('customer', 'restaurant', 'driver', 'admin');
create type order_status as enum ('new', 'preparing', 'ready', 'delivering', 'delivered', 'cancelled');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text, phone text,
  role user_role not null default 'customer',
  created_at timestamptz not null default now()
);
create table app_settings (
  id int primary key default 1 check (id = 1),
  commission_pct numeric(5,2) not null default 12 check (commission_pct between 0 and 30),
  delivery_fee int not null default 8000 check (delivery_fee >= 0)
);
insert into app_settings default values;

create table addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  label text not null default 'Uy', text text, lat double precision, lng double precision,
  created_at timestamptz not null default now(),
  check (coalesce(trim(text), '') <> '' or (lat is not null and lng is not null))
);
create table restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null, emoji text not null default '🍽️',
  code text not null unique,
  owner_id uuid references profiles on delete set null,
  is_open boolean not null default true, is_blocked boolean not null default false,
  eta text not null default '30–40 daq', created_at timestamptz not null default now()
);
create table menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  name text not null, price int not null check (price >= 1000), emoji text not null default '🍽️',
  is_available boolean not null default true, created_at timestamptz not null default now()
);
create table orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references profiles, restaurant_id uuid not null references restaurants,
  address_text text, lat double precision, lng double precision, note text,
  status order_status not null default 'new',
  subtotal int not null default 0, delivery_fee int not null default 0, commission int not null default 0, total int not null default 0,
  payment_method text not null default 'cash',
  created_at timestamptz not null default now()
);
create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  item_id uuid references menu_items on delete set null,
  name text not null, price int not null, qty int not null check (qty > 0)
);
create table drivers (
  user_id uuid primary key default auth.uid() references profiles on delete cascade,
  full_name text not null, phone text not null, car text not null, plate text not null, license_no text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  is_online boolean not null default false, created_at timestamptz not null default now()
);

-- Yangi foydalanuvchi uchun profil
create function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), new.phone);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

create function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;
create function owns_restaurant(rid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from restaurants where id = rid and owner_id = auth.uid() and not is_blocked) $$;

-- Ruxsatlar: hech kim (kirmagan) hech narsa koʻra olmaydi; kirganlar faqat kerakli ustunlarni.
revoke all on all tables in schema public from anon, authenticated;
grant select on profiles, app_settings, addresses, menu_items, orders, order_items, drivers to authenticated;
grant update (full_name, phone) on profiles to authenticated;
grant insert, delete on addresses to authenticated;
grant insert (user_id, full_name, phone, car, plate, license_no) on drivers to authenticated;
-- restoran "code" ustuni mijozlarga KOʻRINMAYDI
grant select (id, name, emoji, owner_id, is_open, is_blocked, eta, created_at) on restaurants to authenticated;
grant update (is_open) on restaurants to authenticated;
grant insert, update, delete on menu_items to authenticated;

alter table profiles enable row level security;
alter table app_settings enable row level security;
alter table addresses enable row level security;
alter table restaurants enable row level security;
alter table menu_items enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table drivers enable row level security;

create policy p_sel on profiles for select to authenticated using (id = auth.uid() or is_admin());
create policy p_upd on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy s_sel on app_settings for select to authenticated using (true);
create policy a_all on addresses for select to authenticated using (user_id = auth.uid());
create policy a_ins on addresses for insert to authenticated with check (user_id = auth.uid());
create policy a_del on addresses for delete to authenticated using (user_id = auth.uid());
create policy r_sel on restaurants for select to authenticated using (not is_blocked or owner_id = auth.uid() or is_admin());
create policy r_upd on restaurants for update to authenticated using (owner_id = auth.uid() and not is_blocked) with check (owner_id = auth.uid());
create policy m_sel on menu_items for select to authenticated using (
  (is_available and exists (select 1 from restaurants r where r.id = restaurant_id and not r.is_blocked)) or owns_restaurant(restaurant_id) or is_admin());
create policy m_ins on menu_items for insert to authenticated with check (owns_restaurant(restaurant_id));
create policy m_upd on menu_items for update to authenticated using (owns_restaurant(restaurant_id)) with check (owns_restaurant(restaurant_id));
create policy m_del on menu_items for delete to authenticated using (owns_restaurant(restaurant_id));
create policy o_sel on orders for select to authenticated using (customer_id = auth.uid() or owns_restaurant(restaurant_id) or is_admin());
create policy oi_sel on order_items for select to authenticated using (exists (select 1 from orders o where o.id = order_id));
create policy d_sel on drivers for select to authenticated using (user_id = auth.uid() or is_admin());
create policy d_ins on drivers for insert to authenticated with check (user_id = auth.uid());

-- Restoran kodi bilan kirish (bir martalik egalik)
create function claim_restaurant(p_code text) returns uuid language plpgsql security definer set search_path = public as $$
declare r restaurants%rowtype;
begin
  if auth.uid() is null then raise exception 'Kirish talab qilinadi'; end if;
  select * into r from restaurants where upper(code) = upper(trim(p_code)) for update;
  if not found then raise exception 'Kod notoʻgʻri'; end if;
  if r.is_blocked then raise exception 'Restoran bloklangan'; end if;
  if r.owner_id is not null and r.owner_id <> auth.uid() then raise exception 'Bu kod allaqachon ishlatilgan'; end if;
  update restaurants set owner_id = auth.uid() where id = r.id;
  update profiles set role = 'restaurant' where id = auth.uid() and role = 'customer';
  return r.id;
end $$;

-- Buyurtma: narxlar serverda hisoblanadi (mijozga ishonilmaydi)
create function place_food_order(p_restaurant uuid, p_address_text text, p_lat double precision, p_lng double precision, p_items jsonb, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare r restaurants%rowtype; s app_settings%rowtype; v_sub int := 0; v_id uuid; it jsonb; mi menu_items%rowtype; q int;
begin
  if auth.uid() is null then raise exception 'Kirish talab qilinadi'; end if;
  select * into r from restaurants where id = p_restaurant;
  if not found or r.is_blocked or not r.is_open then raise exception 'Restoran hozir buyurtma qabul qilmaydi'; end if;
  if coalesce(trim(p_address_text), '') = '' and (p_lat is null or p_lng is null) then raise exception 'Yetkazish manzilini kiriting'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Savat boʻsh'; end if;
  select * into s from app_settings where id = 1;
  insert into orders (customer_id, restaurant_id, address_text, lat, lng, note, delivery_fee)
  values (auth.uid(), p_restaurant, left(p_address_text, 300), p_lat, p_lng, left(p_note, 300), s.delivery_fee) returning id into v_id;
  for it in select * from jsonb_array_elements(p_items) loop
    q := (it->>'qty')::int;
    if q is null or q < 1 or q > 50 then raise exception 'Miqdor notoʻgʻri'; end if;
    select * into mi from menu_items where id = (it->>'item_id')::uuid and restaurant_id = p_restaurant and is_available;
    if not found then raise exception 'Mahsulot topilmadi'; end if;
    insert into order_items (order_id, item_id, name, price, qty) values (v_id, mi.id, mi.name, mi.price, q);
    v_sub := v_sub + mi.price * q;
  end loop;
  update orders set subtotal = v_sub, commission = round(v_sub * s.commission_pct / 100), total = v_sub + s.delivery_fee where id = v_id;
  return v_id;
end $$;

-- Holatni oʻzgartirish: restoran faqat oldinga, mijoz faqat "yangi"ni bekor qila oladi
create function set_order_status(p_order uuid, p_status order_status) returns void language plpgsql security definer set search_path = public as $$
declare o orders%rowtype; cur int; nxt int;
begin
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'Buyurtma topilmadi'; end if;
  cur := array_position(enum_range(null::order_status), o.status);
  nxt := array_position(enum_range(null::order_status), p_status);
  if is_admin() then null;
  elsif owns_restaurant(o.restaurant_id) then
    if not ((nxt = cur + 1 and p_status <> 'cancelled') or (p_status = 'cancelled' and o.status in ('new', 'preparing'))) then
      raise exception 'Bu holatga oʻtib boʻlmaydi'; end if;
  elsif o.customer_id = auth.uid() then
    if not (p_status = 'cancelled' and o.status = 'new') then raise exception 'Faqat yangi buyurtmani bekor qilish mumkin'; end if;
  else raise exception 'Ruxsat yoʻq'; end if;
  update orders set status = p_status where id = p_order;
end $$;

-- Admin funksiyalari
create function admin_create_restaurant(p_name text) returns text language plpgsql security definer set search_path = public as $$
declare pre text; c text; i int; alpha text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if not is_admin() then raise exception 'Ruxsat yoʻq'; end if;
  pre := left(regexp_replace(upper(p_name), '[^A-Z]', '', 'g'), 6); if pre = '' then pre := 'ELGO'; end if;
  loop
    c := pre || '-';
    for i in 1..6 loop c := c || substr(alpha, (get_byte(gen_random_bytes(1), 0) % 32) + 1, 1); end loop;
    exit when not exists (select 1 from restaurants where code = c);
  end loop;
  insert into restaurants (name, code) values (trim(p_name), c);
  return c;
end $$;
create function admin_restaurants() returns table (id uuid, name text, emoji text, code text, owner_id uuid, is_open boolean, is_blocked boolean, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Ruxsat yoʻq'; end if;
  return query select r.id, r.name, r.emoji, r.code, r.owner_id, r.is_open, r.is_blocked, r.created_at from restaurants r order by r.created_at desc;
end $$;
create function admin_set_blocked(p_id uuid, p_blocked boolean) returns void language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception 'Ruxsat yoʻq'; end if; update restaurants set is_blocked = p_blocked where id = p_id; end $$;
create function admin_set_commission(p_pct numeric) returns void language plpgsql security definer set search_path = public as $$
begin if not is_admin() then raise exception 'Ruxsat yoʻq'; end if; update app_settings set commission_pct = p_pct where id = 1; end $$;
create function admin_set_driver_status(p_user uuid, p_status text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Ruxsat yoʻq'; end if;
  update drivers set status = p_status, is_online = case when p_status = 'approved' then is_online else false end where user_id = p_user;
  if p_status = 'approved' then update profiles set role = 'driver' where id = p_user and role = 'customer'; end if;
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on function claim_restaurant, place_food_order, set_order_status, admin_create_restaurant, admin_restaurants,
  admin_set_blocked, admin_set_commission, admin_set_driver_status, is_admin, owns_restaurant to authenticated;

alter publication supabase_realtime add table orders;
