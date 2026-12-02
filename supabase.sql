-- Se pega UNA vez en Supabase > SQL Editor.
-- El código de familia se cambia allí, donde pone AQUI, y no en este archivo: es público.
-- Debe tener 8 letras o números, o más.
create schema if not exists privado;

create table if not exists privado.ajustes (
  unico boolean primary key default true check (unico),
  codigo text not null
);

create table if not exists privado.aportes (
  id bigint generated always as identity primary key,
  token uuid not null unique,
  regalo text not null check (length(regalo) between 1 and 200),
  nombre text not null check (length(nombre) between 1 and 40),
  centimos integer not null check (centimos between 0 and 1000000),
  creado timestamptz not null default now()
);
create index if not exists aportes_regalo on privado.aportes (regalo);

alter table privado.ajustes enable row level security;
alter table privado.aportes enable row level security;
revoke all on schema privado from public;

alter table privado.ajustes drop constraint if exists ajustes_codigo_check;
alter table privado.ajustes add constraint ajustes_codigo_check check (length(codigo) >= 8);

insert into privado.ajustes (codigo) values ('AQUI')
on conflict (unico) do update set codigo = excluded.codigo;

create or replace function privado.comprobar(p_codigo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from privado.ajustes where codigo = p_codigo) then
    raise exception 'CODIGO';
  end if;
end $$;

-- Ver todo. El token solo se devuelve a quien ya lo tiene.
create or replace function public.ver_aportes(p_codigo text, p_tokens uuid[])
returns table (regalo text, nombre text, centimos integer, token uuid)
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.comprobar(p_codigo);
  return query
    select a.regalo, a.nombre, a.centimos,
           case when a.token = any(p_tokens) then a.token end
    from privado.aportes a order by a.id;
end $$;

-- Apuntarse. p_precio = 0 significa que el regalo no tiene precio.
create or replace function public.apuntar(
  p_codigo text, p_token uuid, p_regalo text, p_nombre text,
  p_centimos integer, p_precio integer) returns void
language plpgsql security definer set search_path = '' as $$
declare v_total bigint; v_filas bigint;
begin
  perform privado.comprobar(p_codigo);
  -- De uno en uno por regalo: evita que dos personas lo cojan a la vez
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_regalo, 0));
  -- Si se repite el mismo envío, no se apunta dos veces
  if exists (select 1 from privado.aportes where token = p_token) then return; end if;

  select coalesce(pg_catalog.sum(centimos), 0), pg_catalog.count(*)
    into v_total, v_filas from privado.aportes where regalo = p_regalo;
  if p_precio is null or p_precio < 0 or p_centimos is null then
    raise exception 'DATOS';
  elsif p_precio = 0 and (v_filas > 0 or p_centimos <> 0) then
    raise exception 'NO_CABE';
  elsif p_precio > 0 and (p_centimos < 1 or v_total + p_centimos > p_precio) then
    raise exception 'NO_CABE';
  end if;
  insert into privado.aportes (token, regalo, nombre, centimos)
  values (p_token, p_regalo, pg_catalog.btrim(p_nombre), p_centimos);
end $$;

create or replace function public.cancelar(p_codigo text, p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.comprobar(p_codigo);
  delete from privado.aportes where token = p_token;
end $$;

revoke all on function privado.comprobar(text) from public;
revoke all on function public.ver_aportes(text, uuid[]) from public;
revoke all on function public.apuntar(text, uuid, text, text, integer, integer) from public;
revoke all on function public.cancelar(text, uuid) from public;
grant execute on function public.ver_aportes(text, uuid[]) to anon;
grant execute on function public.apuntar(text, uuid, text, text, integer, integer) to anon;
grant execute on function public.cancelar(text, uuid) to anon;
