-- Migration 015: Add sport_id and league columns to rpl_cricket_teams
ALTER TABLE rpl_cricket_teams ADD COLUMN sport_id VARCHAR(30) NOT NULL DEFAULT 'cricket';
ALTER TABLE rpl_cricket_teams ADD COLUMN league VARCHAR(30) DEFAULT 'main';
UPDATE rpl_cricket_teams SET league = 'main' WHERE sport_id = 'cricket' AND league IS NULL;
