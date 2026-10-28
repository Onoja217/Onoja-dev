-- Keep contact submissions private until an explicit, owner-scoped review path exists.
-- The public portfolio only needs INSERT for its contact form; no frontend read path
-- is implemented. Do not allow arbitrary authenticated visitors to read all messages.

DROP POLICY IF EXISTS "authenticated_can_read_messages" ON public.contact_messages;

REVOKE SELECT ON TABLE public.contact_messages FROM anon, authenticated, public;
