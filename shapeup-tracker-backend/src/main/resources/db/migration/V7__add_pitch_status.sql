-- =====================================================
-- PITCH STATUS
-- =====================================================
-- Where the project's pitch is in the Shape Up lifecycle. The allowed moves between states live in the
-- domain (PitchStatus.java); the database only guards the set of values. Existing projects start as SHAPING.
ALTER TABLE objects.projects
    ADD COLUMN pitch_status VARCHAR(16) NOT NULL DEFAULT 'SHAPING',
    ADD CONSTRAINT chk_projects_pitch_status
        CHECK (pitch_status IN ('SHAPING', 'PITCHED', 'BET', 'SHIPPED', 'SHELVED'));
