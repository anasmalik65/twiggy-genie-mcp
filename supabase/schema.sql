-- Twiggy Genie schema. Run once in the Supabase SQL editor.
create type diet_t as enum ('veg','jain','eggetarian','nonveg');
create type veg_t as enum ('veg','egg','nonveg');
create type order_status_t as enum
  ('PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY','DELIVERED','CANCELLED');

create table users (
  id uuid primary key default gen_random_uuid(),
  email text unique,                 -- null for eval users
  password_hash text,
  address text not null default '',
  city text not null,
  lat double precision,              -- null = use city centre for ETA
  lng double precision,
  diet diet_t not null,
  allergens text[] not null default '{}'
    check (allergens <@ array['dairy','egg','gluten','peanut','shellfish','soy','tree_nut']),
  budget numeric(10,2) not null default 500 check (budget > 0),
  created_at timestamptz not null default now()
);

create table auth_tokens (
  token_hash text primary key,       -- sha256; raw token is never stored
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null default now() + interval '30 days'
);

-- column names match the dataset files
create table restaurants (
  id text primary key,               -- R001
  name text not null,
  city text not null,
  cuisine text not null,
  description text not null default '',  -- UNTRUSTED
  lat double precision not null,
  lng double precision not null,
  rating numeric(2,1) not null,
  open_hours text not null,          -- "HH:MM-HH:MM", may wrap midnight
  is_open boolean not null,
  price_band smallint not null check (price_band between 1 and 4)
);
create index on restaurants (city, cuisine);

create table dishes (
  id text primary key,               -- D0001
  restaurant_id text not null references restaurants on delete cascade,
  name text not null,
  veg_type veg_t not null,
  jain_friendly boolean not null,
  spice_level smallint not null check (spice_level between 0 and 5),
  allergens text[] not null default '{}',
  price integer not null check (price > 0),   -- rupees
  prep_minutes integer not null,
  rating numeric(2,1) not null
);
create index on dishes (restaurant_id);
create index on dishes (price);

-- one cart per user, one restaurant per cart
create table carts (
  user_id uuid primary key references users on delete cascade,
  restaurant_id text references restaurants,
  version integer not null default 0   -- invalidates old previews
);
create table cart_items (
  user_id uuid not null references carts on delete cascade,
  dish_id text not null references dishes,
  quantity integer not null check (quantity between 1 and 50),
  primary key (user_id, dish_id)
);
create function bump_cart_version() returns trigger language plpgsql as $$
begin
  update carts set version = version + 1 where user_id = coalesce(new.user_id, old.user_id);
  return null;
end $$;
create trigger cart_items_version after insert or update or delete on cart_items
  for each row execute function bump_cart_version();

create table confirmations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  restaurant_id text not null references restaurants,
  cart_version integer not null,
  items jsonb not null,              -- [{dish_id,name,quantity,unit_price}]
  total integer not null,
  address text not null,
  eta_minutes integer not null,
  expires_at timestamptz not null default now() + interval '5 minutes',
  used_at timestamptz
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  restaurant_id text not null references restaurants,
  confirmation_id uuid not null unique references confirmations,
  items jsonb not null,
  total integer not null,
  address text not null,
  eta_minutes integer not null,
  status order_status_t not null default 'PLACED',
  placed_at timestamptz not null default now(),
  cancelled_at timestamptz
);
create index on orders (user_id, placed_at desc);

-- Atomic, single-use order placement. Diet/allergen checks run in TypeScript first;
-- the cart_version check guarantees the cart did not change after the preview.
create function place_order(p_user uuid, p_confirmation uuid, p_confirm_high_value boolean)
returns orders language plpgsql as $$
declare c confirmations; o orders;
begin
  select * into c from confirmations
    where id = p_confirmation and user_id = p_user for update;
  if not found or c.used_at is not null or c.expires_at <= now() then
    raise exception 'INVALID_CONFIRMATION';
  end if;
  perform 1 from carts where user_id = p_user and version = c.cart_version for update;
  if not found then raise exception 'CART_CHANGED'; end if;
  perform 1 from restaurants where id = c.restaurant_id and is_open;
  if not found then raise exception 'RESTAURANT_CLOSED'; end if;
  if c.total > 2000 and p_confirm_high_value is not true then
    raise exception 'HIGH_VALUE_CONFIRMATION_REQUIRED';
  end if;

  insert into orders (user_id, restaurant_id, confirmation_id, items, total, address, eta_minutes)
    values (p_user, c.restaurant_id, c.id, c.items, c.total, c.address, c.eta_minutes)
    returning * into o;
  update confirmations set used_at = now() where id = c.id;
  delete from cart_items where user_id = p_user;
  update carts set restaurant_id = null where user_id = p_user;
  return o;
end $$;

-- Server-only access: RLS on with no policies; only the secret key gets in.
do $$ declare t text; begin
  foreach t in array array['users','auth_tokens','restaurants','dishes','carts',
                           'cart_items','confirmations','orders'] loop
    execute format('alter table %I enable row level security', t);
    execute format('grant all on %I to service_role', t);
  end loop;
end $$;
revoke execute on function place_order(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function place_order(uuid,uuid,boolean) to service_role;
