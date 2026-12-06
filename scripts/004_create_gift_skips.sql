-- Personer som ikke skal ha gave for en gitt anledning/år (huket av på handlelisten uten kjøp)
CREATE TABLE IF NOT EXISTS gift_skips (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  person_id UUID NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  occasion TEXT NOT NULL,
  occasion_custom TEXT NOT NULL DEFAULT '', -- tom streng når ikke 'annet', slik at unik-indeksen virker
  year INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_gift_skips_unique
  ON gift_skips(person_id, occasion, occasion_custom, year);
CREATE INDEX IF NOT EXISTS idx_gift_skips_user_id ON gift_skips(user_id);
