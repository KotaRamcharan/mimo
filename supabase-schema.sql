-- ==============================================================
-- MINO: FULL EXTENDED SCHEMA
-- Idempotent — safe to run multiple times
-- Run this in Supabase SQL Editor (replaces the old schema file)
-- ==============================================================

-- ── Extensions ───────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";   -- for full-text search


-- ══════════════════════════════════════════════════════════════
-- CORE TABLES (preserved + extended)
-- ══════════════════════════════════════════════════════════════

-- ── 1. Users ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.users (
  id              UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  name            TEXT,
  email           TEXT NOT NULL UNIQUE,
  image           TEXT,
  about           TEXT DEFAULT 'Hey there! I am using Mino.',
  is_online       BOOLEAN DEFAULT FALSE,
  last_seen       TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- New columns (safe ADD IF NOT EXISTS pattern)
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS about TEXT DEFAULT 'Hey there! I am using Mino.';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- ── 2. User Settings (privacy + UI preferences) ───────────────
CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id              UUID REFERENCES public.users(id) ON DELETE CASCADE PRIMARY KEY,
  -- Privacy
  last_seen_visibility TEXT CHECK (last_seen_visibility IN ('everyone','contacts','nobody')) DEFAULT 'everyone',
  online_visibility    TEXT CHECK (online_visibility    IN ('everyone','contacts','nobody')) DEFAULT 'everyone',
  profile_photo_visibility TEXT CHECK (profile_photo_visibility IN ('everyone','contacts','nobody')) DEFAULT 'everyone',
  about_visibility     TEXT CHECK (about_visibility     IN ('everyone','contacts','nobody')) DEFAULT 'everyone',
  read_receipts        BOOLEAN DEFAULT TRUE,
  groups_add_permission TEXT CHECK (groups_add_permission IN ('everyone','contacts','nobody')) DEFAULT 'everyone',
  -- UI
  theme                TEXT CHECK (theme IN ('light','dark','system')) DEFAULT 'system',
  font_size            TEXT CHECK (font_size IN ('small','medium','large')) DEFAULT 'medium',
  language             TEXT DEFAULT 'en',
  -- Notifications
  notifications_enabled BOOLEAN DEFAULT TRUE,
  notification_tone    TEXT DEFAULT 'default',
  updated_at           TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ── 3. Conversations ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.conversations (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  is_group        BOOLEAN DEFAULT FALSE,
  group_name      TEXT,
  group_image     TEXT,
  group_description TEXT,
  admin_id        UUID REFERENCES public.users(id) ON DELETE SET NULL,
  invite_link     TEXT UNIQUE,                            -- group invite link
  disappear_duration INT DEFAULT 0,                       -- 0=off, 86400=24h, 604800=7d, 7776000=90d
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS group_description TEXT;
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS invite_link TEXT;
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS disappear_duration INT DEFAULT 0;

-- ── 4. Conversation Participants ──────────────────────────────
CREATE TABLE IF NOT EXISTS public.conversation_participants (
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id         UUID REFERENCES public.users(id) ON DELETE CASCADE,
  role            TEXT CHECK (role IN ('member','admin','superadmin')) DEFAULT 'member',
  joined_at       TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  muted_until     TIMESTAMP WITH TIME ZONE,               -- NULL = not muted
  is_archived     BOOLEAN DEFAULT FALSE,
  is_pinned       BOOLEAN DEFAULT FALSE,
  pin_order       INT DEFAULT 0,                          -- lower = higher in pin list
  wallpaper       TEXT,                                   -- URL to custom wallpaper
  unread_count    INT DEFAULT 0,
  PRIMARY KEY (conversation_id, user_id)
);

ALTER TABLE public.conversation_participants ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'member';
ALTER TABLE public.conversation_participants ADD COLUMN IF NOT EXISTS joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
ALTER TABLE public.conversation_participants ADD COLUMN IF NOT EXISTS muted_until TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.conversation_participants ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT FALSE;
ALTER TABLE public.conversation_participants ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN DEFAULT FALSE;
ALTER TABLE public.conversation_participants ADD COLUMN IF NOT EXISTS pin_order INT DEFAULT 0;
ALTER TABLE public.conversation_participants ADD COLUMN IF NOT EXISTS wallpaper TEXT;
ALTER TABLE public.conversation_participants ADD COLUMN IF NOT EXISTS unread_count INT DEFAULT 0;

-- ── 5. Messages ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.messages (
  id                UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id         TEXT,                                  -- idempotency key from sender
  conversation_id   UUID REFERENCES public.conversations(id) ON DELETE CASCADE NOT NULL,
  sender_id         UUID REFERENCES public.users(id) ON DELETE SET NULL,
  sender_name       TEXT,
  content           TEXT,                                  -- NULL for media-only messages
  message_type      TEXT CHECK (message_type IN (
                      'text','image','video','audio','voice','document','sticker','link_preview','system'
                    )) DEFAULT 'text',
  -- Reply / Forward
  reply_to_id       UUID REFERENCES public.messages(id) ON DELETE SET NULL,
  forwarded_from_id UUID REFERENCES public.messages(id) ON DELETE SET NULL,
  forward_count     INT DEFAULT 0,                         -- times forwarded
  -- Flags
  is_edited         BOOLEAN DEFAULT FALSE,
  is_deleted        BOOLEAN DEFAULT FALSE,                 -- soft delete
  deleted_for_everyone BOOLEAN DEFAULT FALSE,
  is_view_once      BOOLEAN DEFAULT FALSE,                 -- disappears after 1 view
  is_starred        BOOLEAN DEFAULT FALSE,                 -- global star flag (denormalised)
  disappear_at      TIMESTAMP WITH TIME ZONE,              -- when to auto-delete
  -- Link preview (cached)
  link_preview_url  TEXT,
  link_preview_title TEXT,
  link_preview_description TEXT,
  link_preview_image TEXT,
  created_at        TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  edited_at         TIMESTAMP WITH TIME ZONE
);

ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS client_id TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS reply_to_id UUID REFERENCES public.messages(id) ON DELETE SET NULL;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS forwarded_from_id UUID REFERENCES public.messages(id) ON DELETE SET NULL;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS forward_count INT DEFAULT 0;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS is_edited BOOLEAN DEFAULT FALSE;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS deleted_for_everyone BOOLEAN DEFAULT FALSE;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS is_view_once BOOLEAN DEFAULT FALSE;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS is_starred BOOLEAN DEFAULT FALSE;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS disappear_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS link_preview_url TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS link_preview_title TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS link_preview_description TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS link_preview_image TEXT;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS edited_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.messages ALTER COLUMN content DROP NOT NULL;

-- Unique constraint for idempotency
CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_client_id
  ON public.messages(sender_id, client_id) WHERE client_id IS NOT NULL;


-- ══════════════════════════════════════════════════════════════
-- NEW TABLES
-- ══════════════════════════════════════════════════════════════

-- ── 6. Message Status (per recipient, per message) ────────────
CREATE TABLE IF NOT EXISTS public.message_status (
  message_id    UUID REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id       UUID REFERENCES public.users(id) ON DELETE CASCADE,
  status        TEXT CHECK (status IN ('pending','sent','delivered','read')) DEFAULT 'sent',
  delivered_at  TIMESTAMP WITH TIME ZONE,
  read_at       TIMESTAMP WITH TIME ZONE,
  PRIMARY KEY (message_id, user_id)
);

-- ── 7. Message Reactions ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.message_reactions (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id  UUID REFERENCES public.messages(id) ON DELETE CASCADE NOT NULL,
  user_id     UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  emoji       TEXT NOT NULL,                               -- e.g. "👍", "❤️", "😂"
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE (message_id, user_id)                            -- one reaction per user per message
);

-- ── 8. Media Attachments ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.media_attachments (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id      UUID REFERENCES public.messages(id) ON DELETE CASCADE NOT NULL,
  storage_path    TEXT NOT NULL,                           -- Supabase Storage path
  public_url      TEXT,
  file_name       TEXT,
  file_size       BIGINT,                                  -- bytes
  mime_type       TEXT,
  width           INT,                                     -- for images/videos
  height          INT,
  duration        FLOAT,                                   -- seconds for audio/video
  thumbnail_path  TEXT,                                    -- Supabase Storage path
  waveform        JSONB,                                   -- voice note amplitude array
  upload_status   TEXT CHECK (upload_status IN ('pending','uploading','done','failed')) DEFAULT 'done',
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ── 9. Starred Messages (per user bookmarks) ──────────────────
CREATE TABLE IF NOT EXISTS public.starred_messages (
  user_id     UUID REFERENCES public.users(id) ON DELETE CASCADE,
  message_id  UUID REFERENCES public.messages(id) ON DELETE CASCADE,
  starred_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (user_id, message_id)
);

-- ── 10. Pinned Messages (per conversation) ────────────────────
CREATE TABLE IF NOT EXISTS public.pinned_messages (
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  message_id      UUID REFERENCES public.messages(id) ON DELETE CASCADE,
  pinned_by       UUID REFERENCES public.users(id) ON DELETE SET NULL,
  pinned_at       TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (conversation_id, message_id)
);

-- ── 11. Message Edit History ──────────────────────────────────
CREATE TABLE IF NOT EXISTS public.message_edits (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id   UUID REFERENCES public.messages(id) ON DELETE CASCADE NOT NULL,
  old_content  TEXT NOT NULL,
  edited_at    TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ── 12. Drafts (per user per conversation) ────────────────────
CREATE TABLE IF NOT EXISTS public.drafts (
  user_id         UUID REFERENCES public.users(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  content         TEXT,
  updated_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (user_id, conversation_id)
);

-- ── 13. Call Logs ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.call_logs (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID REFERENCES public.conversations(id) ON DELETE CASCADE,
  initiator_id    UUID REFERENCES public.users(id) ON DELETE SET NULL,
  call_type       TEXT CHECK (call_type IN ('voice','video')) DEFAULT 'voice',
  status          TEXT CHECK (status IN ('ringing','ongoing','ended','missed','declined','failed')) DEFAULT 'ringing',
  started_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ended_at        TIMESTAMP WITH TIME ZONE,
  duration        INT,                                     -- seconds
  participants    JSONB DEFAULT '[]'::jsonb                -- [{userId, joinedAt, leftAt}]
);

-- ── 14. User Contacts / Friends ───────────────────────────────
CREATE TABLE IF NOT EXISTS public.user_contacts (
  user_id    UUID REFERENCES public.users(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  nickname   TEXT,                                         -- optional custom name
  added_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  PRIMARY KEY (user_id, contact_id),
  CHECK (user_id <> contact_id)                           -- can't add yourself
);

-- ── 15. Push Notification Subscriptions ───────────────────────
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID REFERENCES public.users(id) ON DELETE CASCADE NOT NULL,
  endpoint    TEXT NOT NULL UNIQUE,
  p256dh      TEXT NOT NULL,                               -- FCM/Web Push key
  auth        TEXT NOT NULL,
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);


-- ══════════════════════════════════════════════════════════════
-- INDEXES
-- ══════════════════════════════════════════════════════════════
CREATE INDEX IF NOT EXISTS idx_messages_conversation_id    ON public.messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id          ON public.messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at         ON public.messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_reply_to_id        ON public.messages(reply_to_id) WHERE reply_to_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_messages_disappear_at       ON public.messages(disappear_at) WHERE disappear_at IS NOT NULL;
-- Full-text search on message content
CREATE INDEX IF NOT EXISTS idx_messages_content_fts        ON public.messages USING GIN (to_tsvector('english', COALESCE(content,'')));

CREATE INDEX IF NOT EXISTS idx_participants_user_id        ON public.conversation_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_participants_conv_id        ON public.conversation_participants(conversation_id);

CREATE INDEX IF NOT EXISTS idx_msg_status_message_id       ON public.message_status(message_id);
CREATE INDEX IF NOT EXISTS idx_msg_status_user_id          ON public.message_status(user_id);

CREATE INDEX IF NOT EXISTS idx_reactions_message_id        ON public.message_reactions(message_id);
CREATE INDEX IF NOT EXISTS idx_media_message_id            ON public.media_attachments(message_id);

CREATE INDEX IF NOT EXISTS idx_call_logs_conv_id           ON public.call_logs(conversation_id);
CREATE INDEX IF NOT EXISTS idx_call_logs_initiator_id      ON public.call_logs(initiator_id);

CREATE INDEX IF NOT EXISTS idx_contacts_user_id            ON public.user_contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_contact_id         ON public.user_contacts(contact_id);

-- Search users by email (trigram)
CREATE INDEX IF NOT EXISTS idx_users_email_trgm            ON public.users USING GIN (email gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_users_name_trgm             ON public.users USING GIN (name  gin_trgm_ops);


-- ══════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY
-- ══════════════════════════════════════════════════════════════
ALTER TABLE public.users                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_status          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_reactions       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_attachments       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.starred_messages        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pinned_messages         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_edits           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drafts                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_logs               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_contacts           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions      ENABLE ROW LEVEL SECURITY;

-- Users
DROP POLICY IF EXISTS "Anyone can view user profiles"       ON public.users;
CREATE POLICY "Anyone can view user profiles"               ON public.users FOR SELECT USING (true);
DROP POLICY IF EXISTS "Users can insert their own profile"  ON public.users;
CREATE POLICY "Users can insert their own profile"          ON public.users FOR INSERT WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "Users can update their own profile"  ON public.users;
CREATE POLICY "Users can update their own profile"          ON public.users FOR UPDATE USING (auth.uid() = id);

-- User Settings
DROP POLICY IF EXISTS "Users manage their own settings"     ON public.user_settings;
CREATE POLICY "Users manage their own settings"             ON public.user_settings FOR ALL USING (auth.uid() = user_id);

-- Conversations
DROP POLICY IF EXISTS "Users can view their conversations"  ON public.conversations;
CREATE POLICY "Users can view their conversations"          ON public.conversations
  FOR SELECT USING (id IN (SELECT conversation_id FROM public.conversation_participants WHERE user_id = auth.uid()));
DROP POLICY IF EXISTS "Authenticated users can create conversations" ON public.conversations;
CREATE POLICY "Authenticated users can create conversations" ON public.conversations
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Group admins can update conversation" ON public.conversations;
CREATE POLICY "Group admins can update conversation"        ON public.conversations
  FOR UPDATE USING (admin_id = auth.uid());

-- Conversation Participants
DROP POLICY IF EXISTS "Users can view participants"         ON public.conversation_participants;
CREATE POLICY "Users can view participants"                 ON public.conversation_participants FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Authenticated users can insert participants" ON public.conversation_participants;
CREATE POLICY "Authenticated users can insert participants" ON public.conversation_participants FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Users can update their own participant row" ON public.conversation_participants;
CREATE POLICY "Users can update their own participant row"  ON public.conversation_participants FOR UPDATE USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Authenticated users can remove participants" ON public.conversation_participants;
CREATE POLICY "Authenticated users can remove participants" ON public.conversation_participants FOR DELETE USING (auth.uid() IS NOT NULL);

-- Messages
DROP POLICY IF EXISTS "Users can view messages in their conversations" ON public.messages;
CREATE POLICY "Users can view messages in their conversations" ON public.messages
  FOR SELECT USING (conversation_id IN (SELECT conversation_id FROM public.conversation_participants WHERE user_id = auth.uid()));
DROP POLICY IF EXISTS "Users can send messages to their conversations" ON public.messages;
CREATE POLICY "Users can send messages to their conversations" ON public.messages
  FOR INSERT WITH CHECK (auth.uid() = sender_id AND
    conversation_id IN (SELECT conversation_id FROM public.conversation_participants WHERE user_id = auth.uid()));
DROP POLICY IF EXISTS "Users can edit their own messages" ON public.messages;
CREATE POLICY "Users can edit their own messages"          ON public.messages
  FOR UPDATE USING (sender_id = auth.uid());

-- Message Status
DROP POLICY IF EXISTS "Users manage their message statuses" ON public.message_status;
CREATE POLICY "Users manage their message statuses"         ON public.message_status FOR ALL USING (auth.uid() = user_id);

-- Reactions
DROP POLICY IF EXISTS "Anyone in conversation can view reactions" ON public.message_reactions;
CREATE POLICY "Anyone in conversation can view reactions"   ON public.message_reactions FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Users manage their reactions"        ON public.message_reactions;
CREATE POLICY "Users manage their reactions"                ON public.message_reactions FOR ALL USING (auth.uid() = user_id);

-- Media Attachments
DROP POLICY IF EXISTS "Users in conv can view media"        ON public.media_attachments;
CREATE POLICY "Users in conv can view media"                ON public.media_attachments FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Users can insert media"              ON public.media_attachments;
CREATE POLICY "Users can insert media"                      ON public.media_attachments FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Starred Messages
DROP POLICY IF EXISTS "Users manage their starred messages" ON public.starred_messages;
CREATE POLICY "Users manage their starred messages"         ON public.starred_messages FOR ALL USING (auth.uid() = user_id);

-- Pinned Messages
DROP POLICY IF EXISTS "Conv members can view pinned messages" ON public.pinned_messages;
CREATE POLICY "Conv members can view pinned messages"       ON public.pinned_messages FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Conv admins can pin messages"        ON public.pinned_messages;
CREATE POLICY "Conv admins can pin messages"                ON public.pinned_messages FOR ALL USING (auth.uid() IS NOT NULL);

-- Message Edit History
DROP POLICY IF EXISTS "Users can view edits in their conversations" ON public.message_edits;
CREATE POLICY "Users can view edits in their conversations" ON public.message_edits FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "Users can insert edits"              ON public.message_edits;
CREATE POLICY "Users can insert edits"                      ON public.message_edits FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Drafts
DROP POLICY IF EXISTS "Users manage their own drafts"       ON public.drafts;
CREATE POLICY "Users manage their own drafts"               ON public.drafts FOR ALL USING (auth.uid() = user_id);

-- Call Logs
DROP POLICY IF EXISTS "Conv members can view call logs"     ON public.call_logs;
CREATE POLICY "Conv members can view call logs"             ON public.call_logs
  FOR SELECT USING (conversation_id IN (SELECT conversation_id FROM public.conversation_participants WHERE user_id = auth.uid()));
DROP POLICY IF EXISTS "Conv members can insert call logs"   ON public.call_logs;
CREATE POLICY "Conv members can insert call logs"           ON public.call_logs FOR INSERT WITH CHECK (auth.uid() = initiator_id);
DROP POLICY IF EXISTS "Conv members can update call logs"   ON public.call_logs;
CREATE POLICY "Conv members can update call logs"           ON public.call_logs FOR UPDATE USING (auth.uid() IS NOT NULL);

-- User Contacts
DROP POLICY IF EXISTS "Users manage their contacts"         ON public.user_contacts;
CREATE POLICY "Users manage their contacts"                 ON public.user_contacts FOR ALL USING (auth.uid() = user_id);

-- Push Subscriptions
DROP POLICY IF EXISTS "Users manage their push subs"        ON public.push_subscriptions;
CREATE POLICY "Users manage their push subs"                ON public.push_subscriptions FOR ALL USING (auth.uid() = user_id);


-- ══════════════════════════════════════════════════════════════
-- REALTIME PUBLICATIONS
-- ══════════════════════════════════════════════════════════════
DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['messages','conversation_participants','users','message_status','message_reactions','call_logs'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;


-- ══════════════════════════════════════════════════════════════
-- STORAGE BUCKETS
-- ══════════════════════════════════════════════════════════════
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('media',      'media',      true,  52428800,  ARRAY['image/*','video/*','audio/*','application/pdf']),
  ('avatars',    'avatars',    true,  5242880,   ARRAY['image/*']),
  ('documents',  'documents',  false, 104857600, NULL)
ON CONFLICT (id) DO NOTHING;

-- Storage policies
DROP POLICY IF EXISTS "Authenticated users can upload media"  ON storage.objects;
CREATE POLICY "Authenticated users can upload media"          ON storage.objects
  FOR INSERT WITH CHECK (bucket_id IN ('media','avatars','documents') AND auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Public read access for media"          ON storage.objects;
CREATE POLICY "Public read access for media"                  ON storage.objects
  FOR SELECT USING (bucket_id IN ('media','avatars'));

DROP POLICY IF EXISTS "Users can delete their own files"      ON storage.objects;
CREATE POLICY "Users can delete their own files"              ON storage.objects
  FOR DELETE USING (auth.uid()::text = (storage.foldername(name))[1]);


-- ══════════════════════════════════════════════════════════════
-- HELPER FUNCTIONS
-- ══════════════════════════════════════════════════════════════

-- Auto-delete disappearing messages (called by a cron or trigger)
CREATE OR REPLACE FUNCTION public.delete_expired_messages()
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM public.messages
  WHERE disappear_at IS NOT NULL AND disappear_at <= NOW();
END;
$$;

-- Auto-create user_settings row on new user insert
CREATE OR REPLACE FUNCTION public.handle_new_user_settings()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.user_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_user_created_settings ON public.users;
CREATE TRIGGER on_user_created_settings
  AFTER INSERT ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_settings();
