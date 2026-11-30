BEGIN;
ALTER TABLE app.membership ADD COLUMN display_name text NOT NULL DEFAULT '' CHECK(length(display_name)<=120);
ALTER TABLE app.membership ADD COLUMN can_sell boolean NOT NULL DEFAULT false;
ALTER TABLE app.membership ADD COLUMN can_view_own_sales boolean NOT NULL DEFAULT false;
ALTER TABLE app.membership ADD COLUMN session_version integer NOT NULL DEFAULT 0 CHECK(session_version>=0);
ALTER TABLE identity.session ADD COLUMN membership_version integer NOT NULL DEFAULT 0 CHECK(membership_version>=0);
GRANT UPDATE(active,can_sell,can_view_own_sales,session_version) ON app.membership TO adega_app;
COMMIT;
