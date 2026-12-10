-- Apply after 202612090003_service_role_privileges.sql (if used).
-- Soft-delete a comment without relying on the public SELECT policy to see
-- the row after deleted_at is set. No existing rows or RLS policies are changed.
create or replace function public.delete_own_comment(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.comments
     set deleted_at = now()
   where id = p_id
     and user_id = (select auth.uid())
     and deleted_at is null;

  -- Identical result for missing, already-deleted, or another user's comment.
  return found;
end;
$$;

revoke all on function public.delete_own_comment(uuid) from public;
grant execute on function public.delete_own_comment(uuid) to authenticated;
notify pgrst, 'reload schema';
