/*
# Create contact_messages table (single-tenant, no auth)

## Purpose
Stores messages submitted through the portfolio contact form so they can be
reviewed and responded to. This is a public-facing portfolio with no sign-in
screen, so the form is submitted anonymously by visitors.

## 1. New Tables
- `contact_messages`
  - `id` (uuid, primary key, auto-generated)
  - `name` (text, not null) — sender's name
  - `email` (text, not null) — sender's email for replies
  - `subject` (text, not null) — short subject line
  - `message` (text, not null) — the message body
  - `created_at` (timestamptz, defaults to now)
  - `is_read` (boolean, default false) — flag for tracking reviewed messages

## 2. Security
- Enable RLS on `contact_messages`.
- Grant INSERT to `anon` + `authenticated` so visitors can submit messages
  through the public form using the anon key.
- Grant SELECT to `authenticated` only (not anon) so a signed-in owner can
  read messages later, but anonymous visitors cannot read anyone's messages.
- INSERT policy allows anyone to create a message (public contact form).
- SELECT policy restricts reads to authenticated sessions only.
- No UPDATE or DELETE grants are issued in this migration.

## 3. Important Notes
1. This is a public contact form on a no-auth portfolio site, so INSERT is
   intentionally open to the anon role.
2. Reads are restricted so submitted messages are not publicly readable.
3. The frontend validates and sanitizes input before inserting; the database
   enforces NOT NULL on all required fields.
*/

CREATE TABLE IF NOT EXISTS contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  subject text NOT NULL,
  message text NOT NULL,
  created_at timestamptz DEFAULT now(),
  is_read boolean NOT NULL DEFAULT false
);

ALTER TABLE contact_messages ENABLE ROW LEVEL SECURITY;

-- INSERT: public (anon + authenticated) can submit contact messages
GRANT INSERT ON contact_messages TO anon, authenticated;

-- SELECT: only authenticated sessions can read messages (owner review)
GRANT SELECT ON contact_messages TO authenticated;

DROP POLICY IF EXISTS "anon_can_submit_messages" ON contact_messages;
CREATE POLICY "anon_can_submit_messages"
ON contact_messages FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "authenticated_can_read_messages" ON contact_messages;
CREATE POLICY "authenticated_can_read_messages"
ON contact_messages FOR SELECT
TO authenticated
USING (true);
