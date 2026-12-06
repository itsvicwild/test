-- Administrator passphrase rotation.
-- The Edge Function lowercases the entered passphrase before hashing it.
update private.admin_config
set passphrase_sha256 = '898033ec46dbd27d5a1549d8bfaf5e1a918f0f4ed632d3533cca802134a78c72',
    updated_at = now()
where id = 1;

do $$
begin
  if not exists (
    select 1 from private.admin_config
    where id = 1
      and passphrase_sha256 = '898033ec46dbd27d5a1549d8bfaf5e1a918f0f4ed632d3533cca802134a78c72'
      and is_enabled = true
  ) then
    raise exception 'Administrator passphrase hash update failed';
  end if;
end;
$$;
