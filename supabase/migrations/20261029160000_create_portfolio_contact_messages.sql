-- Store personal portfolio contact messages separately from Stonez Digital business enquiries.
-- Public visitors may submit valid messages, but cannot read, update, or delete submissions.
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text not null,
  message text not null,
  created_at timestamptz not null default now(),
  constraint contact_messages_name_length check (char_length(btrim(name)) between 2 and 100),
  constraint contact_messages_email_length check (char_length(btrim(email)) between 3 and 254),
  constraint contact_messages_email_format check (btrim(email) ~* '^[^[:space:]@]+@[^[:space:]@]+\\.[^[:space:]@]+$'),
  constraint contact_messages_subject_length check (char_length(btrim(subject)) between 3 and 150),
  constraint contact_messages_message_length check (char_length(btrim(message)) between 10 and 5000)
);

alter table public.contact_messages enable row level security;
revoke all on table public.contact_messages from anon, authenticated, public;
grant insert on table public.contact_messages to anon, authenticated;

drop policy if exists "public_can_submit_contact_messages" on public.contact_messages;
create policy "public_can_submit_contact_messages"
  on public.contact_messages
  for insert
  to anon, authenticated
  with check (
    char_length(btrim(name)) between 2 and 100
    and char_length(btrim(email)) between 3 and 254
    and btrim(email) ~* '^[^[:space:]@]+@[^[:space:]@]+\\.[^[:space:]@]+$'
    and char_length(btrim(subject)) between 3 and 150
    and char_length(btrim(message)) between 10 and 5000
  );

comment on table public.contact_messages is 'Private personal portfolio contact messages; public clients may insert only and cannot read submissions.';
