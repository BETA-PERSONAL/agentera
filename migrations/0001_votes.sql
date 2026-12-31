-- The votes of the readers.
--
-- The address of a reader is never stored. The row holds the name of the
-- pick, the date and the time of the vote (in milliseconds), and a hash of
-- the pick and the address: the hash stands for one reader of one pick, and
-- the pick is inside it, so the votes of one reader cannot be linked to
-- each other.
--
-- The row is deleted when the vote is older than thirty days. The Function
-- deletes the old rows itself, on every request it answers.

CREATE TABLE IF NOT EXISTS votes (
	pick TEXT NOT NULL,
	token TEXT NOT NULL,
	created_at INTEGER NOT NULL,
	PRIMARY KEY (pick, token)
);

-- The cleanup of the old rows walks this index.
CREATE INDEX IF NOT EXISTS votes_created_at ON votes (created_at);
