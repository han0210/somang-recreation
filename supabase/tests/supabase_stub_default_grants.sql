-- TEST ONLY: projects with "automatically expose new tables" enabled get broad default privileges
-- on new public objects. Emulated so the migration's revokes are exercised.
-- scripts/test-db.sh runs the suite with and without this file (strict mode).
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
