-- Execute once as local PostgreSQL administrator; runtime login password set separately.
CREATE ROLE adega_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
