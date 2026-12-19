-- A draft enrollment can be cancelled before it ever starts. The original rule ("only a draft may have no
-- enrolled_at") made that impossible: cancelling a draft set status = 'cancelled' with enrolled_at still empty.
-- A cancelled enrollment may now have no enrolled_at (it never began); every other started status still needs one.
-- (0002 is already applied in shared databases and must not be edited, so this is a new migration.)

ALTER TABLE enrollments DROP CONSTRAINT enrollments_check2;
ALTER TABLE enrollments
  ADD CONSTRAINT enrollments_started_has_enrolled_at
  CHECK (status IN ('draft', 'cancelled') OR enrolled_at IS NOT NULL);
