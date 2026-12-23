-- Reçus vendeur Marketplace + résolution des commandes à livrer
-- Supabase → SQL Editor → Run (une fois)

alter table public.marketplace_purchases
  add column if not exists status text not null default 'paid';

alter table public.marketplace_purchases
  add column if not exists resolved_at timestamptz;

alter table public.marketplace_purchases
  add column if not exists resolve_note text default '';

drop policy if exists "purchases_select_seller" on public.marketplace_purchases;
create policy "purchases_select_seller" on public.marketplace_purchases
  for select using (
    exists (
      select 1
      from public.marketplace_listings l
      where l.id = listing_id
        and l.seller_id = auth.uid()
    )
  );

create or replace function public.dcs_seller_receipts()
returns table (
  id uuid,
  listing_id uuid,
  title text,
  buyer_id uuid,
  buyer_name text,
  price_pi numeric,
  created_at timestamptz,
  status text,
  resolved_at timestamptz,
  resolve_note text
)
language sql
security definer
set search_path = public
stable
as $$
  select
    p.id,
    p.listing_id,
    coalesce(l.title, 'Article') as title,
    p.buyer_id,
    coalesce(
      nullif(pr.display_name, ''),
      nullif(pr.pi_username, ''),
      nullif(pr.username, ''),
      'Acheteur'
    ) as buyer_name,
    p.price_pi,
    p.created_at,
    coalesce(nullif(p.status, ''), 'paid') as status,
    p.resolved_at,
    coalesce(p.resolve_note, '') as resolve_note
  from public.marketplace_purchases p
  join public.marketplace_listings l on l.id = p.listing_id
  left join public.profiles pr on pr.id = p.buyer_id
  where l.seller_id = auth.uid()
  order by p.created_at desc;
$$;

create or replace function public.dcs_resolve_marketplace_order(
  p_purchase_id uuid,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rec record;
begin
  if uid is null then
    raise exception 'Non authentifié';
  end if;

  select p.id, p.status, l.seller_id, l.title
    into rec
  from public.marketplace_purchases p
  join public.marketplace_listings l on l.id = p.listing_id
  where p.id = p_purchase_id
  for update of p;

  if rec.id is null then
    raise exception 'Commande introuvable';
  end if;
  if rec.seller_id is distinct from uid then
    raise exception 'Seul le vendeur peut résoudre cette commande';
  end if;

  update public.marketplace_purchases
  set
    status = 'resolved',
    resolved_at = coalesce(resolved_at, now()),
    resolve_note = left(coalesce(p_note, ''), 280)
  where id = p_purchase_id;

  return jsonb_build_object('ok', true, 'id', p_purchase_id, 'title', rec.title, 'status', 'resolved');
end;
$$;

grant execute on function public.dcs_seller_receipts() to authenticated;
grant execute on function public.dcs_resolve_marketplace_order(uuid, text) to authenticated;
