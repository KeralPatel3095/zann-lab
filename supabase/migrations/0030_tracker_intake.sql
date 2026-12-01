-- The tracker column Digital/Impression, saved as digital or physical.
ALTER TABLE cases ADD COLUMN IF NOT EXISTS tracker_intake text NOT NULL DEFAULT '';
