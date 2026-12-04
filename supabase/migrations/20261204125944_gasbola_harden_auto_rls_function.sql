-- Restrict direct RPC execution; the installed DDL event trigger remains active.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
