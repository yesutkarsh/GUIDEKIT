-- GuideKit security hardening v1
-- Apply with a migration/admin identity. Application identities must never own
-- tenant tables and must be NOBYPASSRLS.

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'guidekit_policy_owner') THEN
    CREATE ROLE guidekit_policy_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE BYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'guidekit_dashboard') THEN
    CREATE ROLE guidekit_dashboard NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'guidekit_runtime') THEN
    CREATE ROLE guidekit_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END $$;

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS owner_developer_id UUID REFERENCES developers(id) ON DELETE RESTRICT;

ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES developers(id);

UPDATE organizations o
SET owner_developer_id = m.developer_id
FROM org_members m
WHERE m.org_id = o.id
  AND m.role = 'owner'
  AND o.owner_developer_id IS NULL;

UPDATE projects p
SET created_by = o.owner_developer_id
FROM organizations o
WHERE o.id = p.org_id AND p.created_by IS NULL;

CREATE TABLE IF NOT EXISTS project_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  developer_id UUID NOT NULL REFERENCES developers(id) ON DELETE CASCADE,
  can_view BOOLEAN NOT NULL DEFAULT FALSE,
  can_edit BOOLEAN NOT NULL DEFAULT FALSE,
  can_publish BOOLEAN NOT NULL DEFAULT FALSE,
  can_manage_runtime BOOLEAN NOT NULL DEFAULT FALSE,
  can_manage_access BOOLEAN NOT NULL DEFAULT FALSE,
  can_delete BOOLEAN NOT NULL DEFAULT FALSE,
  granted_by UUID REFERENCES developers(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT project_permissions_project_developer_uq UNIQUE (project_id, developer_id),
  CONSTRAINT project_permissions_view_dependency CHECK (
    can_view OR NOT (can_edit OR can_publish OR can_manage_runtime OR can_manage_access OR can_delete)
  )
);
CREATE INDEX IF NOT EXISTS project_permissions_developer_idx ON project_permissions(developer_id);

CREATE TABLE IF NOT EXISTS workspace_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  email_normalized TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  invited_by UUID NOT NULL REFERENCES developers(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_by UUID REFERENCES developers(id),
  accepted_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS workspace_invitations_org_idx ON workspace_invitations(org_id, created_at);
CREATE INDEX IF NOT EXISTS workspace_invitations_email_idx ON workspace_invitations(email_normalized);

CREATE TABLE IF NOT EXISTS project_security_settings (
  project_id UUID PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  country_mode TEXT NOT NULL DEFAULT 'worldwide' CHECK (country_mode IN ('worldwide', 'allowlist')),
  allowed_countries JSONB NOT NULL DEFAULT '[]'::jsonb,
  quota_preset TEXT CHECK (quota_preset IN ('strict', 'balanced', 'custom')),
  messages_per_minute INT CHECK (messages_per_minute BETWEEN 1 AND 30),
  messages_per_session_day INT CHECK (messages_per_session_day BETWEEN 10 AND 1000),
  messages_per_project_day INT CHECK (messages_per_project_day BETWEEN 100 AND 50000),
  configured_by UUID REFERENCES developers(id),
  configured_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rate_limit_windows (
  bucket_hash TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count INT NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (bucket_hash, window_start)
);
CREATE INDEX IF NOT EXISTS rate_limit_windows_expires_idx ON rate_limit_windows(expires_at);

CREATE TABLE IF NOT EXISTS security_audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  actor_developer_id UUID REFERENCES developers(id),
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  request_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS security_audit_events_org_idx ON security_audit_events(org_id, created_at);
CREATE INDEX IF NOT EXISTS security_audit_events_project_idx ON security_audit_events(project_id, created_at);

-- Existing workspace members keep access during migration. Owners remain
-- implicit; non-owner members receive explicit per-project Viewer grants.
INSERT INTO project_permissions (project_id, developer_id, can_view, granted_by)
SELECT p.id, m.developer_id, TRUE, o.owner_developer_id
FROM projects p
JOIN organizations o ON o.id = p.org_id
JOIN org_members m ON m.org_id = p.org_id
WHERE m.role <> 'owner'
ON CONFLICT (project_id, developer_id) DO NOTHING;

CREATE OR REPLACE FUNCTION current_developer_id() RETURNS UUID
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.current_developer_id', TRUE), '')::UUID
$$;

CREATE OR REPLACE FUNCTION current_runtime_project_id() RETURNS UUID
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.current_project_id', TRUE), '')::UUID
$$;

CREATE OR REPLACE FUNCTION has_project_access(p_project_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM projects p
    JOIN organizations o ON o.id = p.org_id
    LEFT JOIN project_permissions g
      ON g.project_id = p.id AND g.developer_id = current_developer_id()
    WHERE p.id = p_project_id
      AND (o.owner_developer_id = current_developer_id() OR g.can_view)
  )
$$;

CREATE OR REPLACE FUNCTION is_org_member(p_org_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (
    SELECT 1 FROM org_members m
    WHERE m.org_id = p_org_id AND m.developer_id = current_developer_id()
  )
$$;

CREATE OR REPLACE FUNCTION is_org_manager(p_org_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (
    SELECT 1 FROM organizations o
    WHERE o.id = p_org_id AND o.owner_developer_id = current_developer_id()
  ) OR EXISTS (
    SELECT 1 FROM org_members m
    WHERE m.org_id = p_org_id
      AND m.developer_id = current_developer_id()
      AND m.role IN ('owner', 'admin')
  )
$$;

CREATE OR REPLACE FUNCTION can_manage_project_access(p_project_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM projects p
    JOIN organizations o ON o.id = p.org_id
    LEFT JOIN project_permissions g
      ON g.project_id = p.id AND g.developer_id = current_developer_id()
    WHERE p.id = p_project_id
      AND (o.owner_developer_id = current_developer_id() OR g.can_manage_access)
  )
$$;

CREATE OR REPLACE FUNCTION can_delegate_project_permissions(
  p_project_id UUID,
  p_can_view BOOLEAN,
  p_can_edit BOOLEAN,
  p_can_publish BOOLEAN,
  p_can_manage_runtime BOOLEAN,
  p_can_manage_access BOOLEAN,
  p_can_delete BOOLEAN
) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM projects p
    JOIN organizations o ON o.id = p.org_id
    WHERE p.id = p_project_id AND o.owner_developer_id = current_developer_id()
  ) OR EXISTS (
    SELECT 1
    FROM project_permissions g
    WHERE g.project_id = p_project_id
      AND g.developer_id = current_developer_id()
      AND g.can_manage_access
      AND (NOT p_can_view OR g.can_view)
      AND (NOT p_can_edit OR g.can_edit)
      AND (NOT p_can_publish OR g.can_publish)
      AND (NOT p_can_manage_runtime OR g.can_manage_runtime)
      AND (NOT p_can_manage_access OR g.can_manage_access)
      AND (NOT p_can_delete OR g.can_delete)
  )
$$;

CREATE OR REPLACE FUNCTION can_bootstrap_creator_grant(
  p_project_id UUID,
  p_developer_id UUID,
  p_can_view BOOLEAN,
  p_can_edit BOOLEAN,
  p_can_publish BOOLEAN,
  p_can_manage_runtime BOOLEAN,
  p_can_manage_access BOOLEAN,
  p_can_delete BOOLEAN
) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT p_developer_id = current_developer_id()
    AND p_can_view AND p_can_edit AND p_can_publish
    AND p_can_manage_runtime AND p_can_manage_access AND p_can_delete
    AND EXISTS (
      SELECT 1 FROM projects p
      WHERE p.id = p_project_id AND p.created_by = current_developer_id()
    )
    AND NOT EXISTS (
      SELECT 1 FROM project_permissions g WHERE g.project_id = p_project_id
    )
$$;

CREATE OR REPLACE FUNCTION has_pending_project_invitation(p_project_id UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM workspace_invitations i
    JOIN developers d ON d.id = current_developer_id()
    WHERE i.project_id = p_project_id
      AND i.email_normalized = lower(d.email)
      AND i.revoked_at IS NULL
      AND i.accepted_at IS NULL
      AND i.expires_at > NOW()
  )
$$;

CREATE OR REPLACE FUNCTION can_accept_invited_grant(
  p_project_id UUID,
  p_developer_id UUID,
  p_can_view BOOLEAN,
  p_can_edit BOOLEAN,
  p_can_publish BOOLEAN,
  p_can_manage_runtime BOOLEAN,
  p_can_manage_access BOOLEAN,
  p_can_delete BOOLEAN
) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public AS $$
  SELECT p_developer_id = current_developer_id() AND EXISTS (
    SELECT 1
    FROM workspace_invitations i
    JOIN developers d ON d.id = current_developer_id()
    WHERE i.project_id = p_project_id
      AND i.email_normalized = lower(d.email)
      AND i.revoked_at IS NULL
      AND i.accepted_at IS NULL
      AND i.expires_at > NOW()
      AND COALESCE((i.permissions ->> 'can_view')::BOOLEAN, FALSE) = p_can_view
      AND COALESCE((i.permissions ->> 'can_edit')::BOOLEAN, FALSE) = p_can_edit
      AND COALESCE((i.permissions ->> 'can_publish')::BOOLEAN, FALSE) = p_can_publish
      AND COALESCE((i.permissions ->> 'can_manage_runtime')::BOOLEAN, FALSE) = p_can_manage_runtime
      AND COALESCE((i.permissions ->> 'can_manage_access')::BOOLEAN, FALSE) = p_can_manage_access
      AND COALESCE((i.permissions ->> 'can_delete')::BOOLEAN, FALSE) = p_can_delete
  )
$$;

REVOKE ALL ON FUNCTION has_project_access(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION current_developer_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION current_runtime_project_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION is_org_member(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION is_org_manager(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION can_manage_project_access(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION can_delegate_project_permissions(UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION can_bootstrap_creator_grant(UUID, UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION has_pending_project_invitation(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION can_accept_invited_grant(UUID, UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN) FROM PUBLIC;
ALTER FUNCTION has_project_access(UUID) OWNER TO guidekit_policy_owner;
ALTER FUNCTION is_org_member(UUID) OWNER TO guidekit_policy_owner;
ALTER FUNCTION is_org_manager(UUID) OWNER TO guidekit_policy_owner;
ALTER FUNCTION can_manage_project_access(UUID) OWNER TO guidekit_policy_owner;
ALTER FUNCTION can_delegate_project_permissions(UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN) OWNER TO guidekit_policy_owner;
ALTER FUNCTION can_bootstrap_creator_grant(UUID, UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN) OWNER TO guidekit_policy_owner;
ALTER FUNCTION has_pending_project_invitation(UUID) OWNER TO guidekit_policy_owner;
ALTER FUNCTION can_accept_invited_grant(UUID, UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN) OWNER TO guidekit_policy_owner;
GRANT USAGE ON SCHEMA public TO guidekit_policy_owner;
GRANT SELECT ON projects, organizations, org_members, developers, project_permissions,
  workspace_invitations TO guidekit_policy_owner;

-- Tenant tables are forced through RLS even when queried by their owner.
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'projects','project_origins','project_keys','project_permissions','project_security_settings',
    'features','feature_versions','feature_embeddings','workflow_steps','published_manifests',
    'knowledge_sources','knowledge_chunks','heal_suggestions','chat_sessions','chat_messages',
    'tour_events','step_resolution_logs','step_resolution_cache','project_usage_daily',
    'security_audit_events'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations FORCE ROW LEVEL SECURITY;
ALTER TABLE org_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_members FORCE ROW LEVEL SECURITY;
ALTER TABLE workspace_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_invitations FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS projects_tenant_isolation ON projects;
CREATE POLICY projects_tenant_isolation ON projects
  USING (id = current_runtime_project_id() OR has_project_access(id))
  WITH CHECK (id = current_runtime_project_id() OR has_project_access(id));

DROP POLICY IF EXISTS projects_manager_create ON projects;
CREATE POLICY projects_manager_create ON projects FOR INSERT
  WITH CHECK (created_by = current_developer_id() AND is_org_manager(org_id));

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'project_origins','project_keys','project_security_settings',
    'features','feature_versions','feature_embeddings','workflow_steps','published_manifests',
    'knowledge_sources','knowledge_chunks','heal_suggestions','chat_sessions','chat_messages',
    'tour_events','step_resolution_logs','step_resolution_cache','project_usage_daily',
    'security_audit_events'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (project_id = current_runtime_project_id() OR has_project_access(project_id)) WITH CHECK (project_id = current_runtime_project_id() OR has_project_access(project_id))',
      t
    );
  END LOOP;
END $$;

DROP POLICY IF EXISTS tenant_isolation ON project_permissions;
DROP POLICY IF EXISTS project_permissions_read ON project_permissions;
DROP POLICY IF EXISTS project_permissions_manage ON project_permissions;
CREATE POLICY project_permissions_read ON project_permissions FOR SELECT
  USING (has_project_access(project_id));
CREATE POLICY project_permissions_manage ON project_permissions FOR ALL
  USING (
    can_manage_project_access(project_id)
    OR (developer_id = current_developer_id() AND has_pending_project_invitation(project_id))
  )
  WITH CHECK (
    can_delegate_project_permissions(
      project_id, can_view, can_edit, can_publish,
      can_manage_runtime, can_manage_access, can_delete
    )
    OR can_bootstrap_creator_grant(
      project_id, developer_id, can_view, can_edit, can_publish,
      can_manage_runtime, can_manage_access, can_delete
    )
    OR can_accept_invited_grant(
      project_id, developer_id, can_view, can_edit, can_publish,
      can_manage_runtime, can_manage_access, can_delete
    )
  );

DROP POLICY IF EXISTS tenant_isolation ON security_audit_events;
CREATE POLICY tenant_isolation ON security_audit_events
  USING (
    (project_id IS NOT NULL AND has_project_access(project_id))
    OR is_org_manager(org_id)
  )
  WITH CHECK (
    (project_id IS NOT NULL AND has_project_access(project_id))
    OR is_org_manager(org_id)
  );

DROP POLICY IF EXISTS organizations_member_access ON organizations;
CREATE POLICY organizations_member_access ON organizations
  USING (
    owner_developer_id = current_developer_id()
    OR is_org_member(id)
  );

DROP POLICY IF EXISTS org_members_self_or_owner ON org_members;
CREATE POLICY org_members_self_or_owner ON org_members
  USING (
    developer_id = current_developer_id()
    OR is_org_manager(org_id)
  )
  WITH CHECK (
    developer_id = current_developer_id()
    OR is_org_manager(org_id)
  );

DROP POLICY IF EXISTS invitations_owner_or_recipient ON workspace_invitations;
CREATE POLICY invitations_owner_or_recipient ON workspace_invitations
  USING (
    is_org_manager(org_id)
    OR (project_id IS NOT NULL AND can_manage_project_access(project_id))
    OR email_normalized = (
      SELECT lower(d.email) FROM developers d WHERE d.id = current_developer_id()
    )
  )
  WITH CHECK (
    is_org_manager(org_id)
    OR (project_id IS NOT NULL AND can_manage_project_access(project_id))
    OR email_normalized = (
      SELECT lower(d.email) FROM developers d WHERE d.id = current_developer_id()
    )
  );

-- Identity/session tables are scoped directly to the authenticated developer.
ALTER TABLE developer_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE developer_sessions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS developer_sessions_self ON developer_sessions;
CREATE POLICY developer_sessions_self ON developer_sessions
  USING (developer_id = current_developer_id())
  WITH CHECK (developer_id = current_developer_id());

ALTER TABLE device_auth_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE device_auth_requests FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS device_auth_self ON device_auth_requests;
CREATE POLICY device_auth_self ON device_auth_requests
  USING (developer_id IS NULL OR developer_id = current_developer_id())
  WITH CHECK (developer_id IS NULL OR developer_id = current_developer_id());

-- Run role creation/grants separately if the managed provider restricts
-- CREATEROLE. Both application logins must be NOSUPERUSER NOBYPASSRLS and
-- must not own any table. The runtime login receives only the minimum grants.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO guidekit_dashboard, guidekit_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO guidekit_dashboard;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO guidekit_dashboard;
GRANT EXECUTE ON FUNCTION current_developer_id(), has_project_access(UUID),
  is_org_member(UUID), is_org_manager(UUID), can_manage_project_access(UUID),
  can_delegate_project_permissions(UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN),
  can_bootstrap_creator_grant(UUID, UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN),
  has_pending_project_invitation(UUID),
  can_accept_invited_grant(UUID, UUID, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN)
  TO guidekit_dashboard;
GRANT EXECUTE ON FUNCTION current_developer_id() TO guidekit_policy_owner;
GRANT SELECT ON projects, project_keys, project_origins, project_security_settings,
  published_manifests, features, feature_versions, workflow_steps, knowledge_sources,
  knowledge_chunks, feature_embeddings, step_resolution_cache TO guidekit_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON chat_sessions, chat_messages, tour_events,
  step_resolution_logs, step_resolution_cache, heal_suggestions, project_usage_daily,
  rate_limit_windows TO guidekit_runtime;
GRANT UPDATE (last_used_at) ON project_keys TO guidekit_runtime;
GRANT EXECUTE ON FUNCTION current_runtime_project_id(), has_project_access(UUID) TO guidekit_runtime;

COMMIT;

-- Provider-admin runbook (replace passwords through the provider secret flow).
-- The migration creates these as NOLOGIN grant roles. Create separate login
-- identities so rerunning the migration never changes a live login role:
-- CREATE ROLE guidekit_dashboard_login LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS
--   PASSWORD '<provider-managed-secret>' IN ROLE guidekit_dashboard;
-- CREATE ROLE guidekit_runtime_login LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS
--   PASSWORD '<provider-managed-secret>' IN ROLE guidekit_runtime;
-- GRANT USAGE ON SCHEMA public TO guidekit_dashboard, guidekit_runtime;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO guidekit_dashboard;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO guidekit_dashboard;
-- GRANT SELECT ON projects, project_keys, project_origins, project_security_settings,
--   published_manifests, features, feature_versions, workflow_steps, knowledge_sources,
--   knowledge_chunks, feature_embeddings, step_resolution_cache TO guidekit_runtime;
-- GRANT SELECT, INSERT, UPDATE ON chat_sessions, chat_messages, tour_events,
--   step_resolution_logs, heal_suggestions, project_usage_daily, rate_limit_windows TO guidekit_runtime;
-- GRANT EXECUTE ON FUNCTION current_runtime_project_id(), has_project_access(UUID) TO guidekit_runtime;
