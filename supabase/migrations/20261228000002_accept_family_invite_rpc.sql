-- ============================================================================
-- ControlEasy — RPC Seguro para Aceitar Convite do Modo Casal / Família
-- ============================================================================

create or replace function public.accept_household_invite(p_invite_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_invite record;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Faça login para aceitar um convite de família.';
  end if;

  select *
  into v_invite
  from public.household_invites
  where upper(invite_code) = upper(trim(p_invite_code))
    and status = 'pending'
    and expires_at > now()
  limit 1;

  if not found then
    raise exception 'Código de convite inválido, expirado ou já utilizado.';
  end if;

  insert into public.household_members (household_id, user_id, role)
  values (v_invite.household_id, v_user_id, 'partner')
  on conflict (household_id, user_id) do nothing;

  update public.household_invites
  set status = 'accepted',
      accepted_by = v_user_id
  where id = v_invite.id;

  update public.profiles
  set active_household_id = v_invite.household_id
  where id = v_user_id;

  return v_invite.household_id;
end;
$$;

revoke all on function public.accept_household_invite(text) from public, anon;
grant execute on function public.accept_household_invite(text) to authenticated;
