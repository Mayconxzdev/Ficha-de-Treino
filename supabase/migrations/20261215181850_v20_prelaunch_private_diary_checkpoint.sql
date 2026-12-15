-- Release checkpoint for accidental client-side overwrites, NOT offsite disaster backup.
-- Private schema is not exposed to Data API. Zero access to anon/authenticated.
-- Account deletion cascades to the checkpoint so deleted profiles are not resurrected.
CREATE TABLE IF NOT EXISTS treinoficha_private.prelaunch_diary_checkpoints (
  release_id text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  revision bigint NOT NULL,
  diary jsonb NOT NULL,
  captured_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (release_id, user_id)
);
ALTER TABLE treinoficha_private.prelaunch_diary_checkpoints ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE treinoficha_private.prelaunch_diary_checkpoints FROM PUBLIC, anon, authenticated;
COMMENT ON TABLE treinoficha_private.prelaunch_diary_checkpoints IS
  'Single prelaunch rollback checkpoint for V20 diary JSONB. Not an offsite backup. Owner-only SQL access; remove after verified private backup/retention review.';
INSERT INTO treinoficha_private.prelaunch_diary_checkpoints
  (release_id,user_id,revision,diary)
SELECT 'v20-integridade-cargas-2026-12-15',user_id,revision,diary
FROM public.treino_diary
ON CONFLICT (release_id,user_id) DO NOTHING;
