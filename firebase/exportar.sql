-- Exporta todo lo que necesita firebase/migrar.mjs (contiene datos personales)
select json_build_object(
 'users',(select json_agg(json_build_object('id',u.id,'email',u.email,'name',u.raw_user_meta_data->>'full_name','created_at',u.created_at,'google_id',i.provider_id)) from auth.users u join auth.identities i on i.user_id=u.id and i.provider='google'),
 'profiles',(select coalesce(json_agg(p),'[]') from public.profiles p),
 'saves',(select coalesce(json_agg(s),'[]') from public.saves s),
 'offers',(select coalesce(json_agg(o order by o.created_at),'[]') from public.offers o where status='open' or (status='sold' and not paid)));
