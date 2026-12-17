-- Borrado de cuenta pedido por Google Play: el jugador borra su propia cuenta desde el juego.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  delete from public.offers where seller = uid and status = 'open';
  update public.offers set buyer = null, buyer_name = null where buyer = uid;
  -- ventas ya cerradas de este vendedor: se quitan (el comprador ya recibió el cultivo)
  delete from public.offers where seller = uid;
  delete from public.saves where user_id = uid;
  delete from public.profiles where id = uid;
  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
