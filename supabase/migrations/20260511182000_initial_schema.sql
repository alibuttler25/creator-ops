-- =====================================================================
-- CreatorOps — initial database schema
-- =====================================================================
-- Tables, indexes, row-level-security policies, functions, and triggers
-- for the CreatorOps workflow coordination platform. Apply with the
-- Supabase CLI:
--
--   supabase db push
--
-- or via psql against the Supabase Postgres connection string.
-- =====================================================================

-- Required for gen_random_uuid().
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =====================================================================
-- TABLES
-- =====================================================================

-- USERS ----------------------------------------------------------------
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  avatar_url TEXT,
  reputation_points INTEGER DEFAULT 0,
  progress_score DECIMAL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- WORKSPACES -----------------------------------------------------------
CREATE TABLE workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  logo_url TEXT,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- WORKSPACE MEMBERS (join — multi-workspace per user) ------------------
CREATE TABLE workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner','manager','creator','editor','uploader')),
  invited_by UUID REFERENCES users(id),
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(workspace_id, user_id)
);

-- WORKSPACE INVITATIONS ------------------------------------------------
CREATE TABLE workspace_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  token TEXT UNIQUE NOT NULL,
  invited_by UUID REFERENCES users(id),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  accepted_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- TASKS ----------------------------------------------------------------
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  assigned_to UUID REFERENCES users(id),
  created_by UUID REFERENCES users(id),
  title TEXT NOT NULL,
  description TEXT,
  priority TEXT CHECK (priority IN ('low','medium','high','urgent')) DEFAULT 'medium',
  status TEXT CHECK (status IN (
    'pending','in_progress','review','revision_needed',
    'approved','upload_ready','completed','blocked','cancelled'
  )) DEFAULT 'pending',
  workflow_stage TEXT CHECK (workflow_stage IN (
    'idea','script','ai_generate','edit','thumbnail','review','upload','done'
  )) DEFAULT 'idea',
  due_date TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- TASK COMMENTS --------------------------------------------------------
CREATE TABLE task_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  comment TEXT NOT NULL,
  is_revision_request BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- TASK UPLOADS ---------------------------------------------------------
CREATE TABLE task_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  uploaded_by UUID REFERENCES users(id),
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size BIGINT,
  expires_at TIMESTAMP WITH TIME ZONE,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- NOTIFICATIONS --------------------------------------------------------
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT CHECK (type IN (
    'task_assigned','revision_requested','approval_received',
    'deadline_warning','upload_ready','workflow_blocked','general'
  )) DEFAULT 'general',
  priority TEXT CHECK (priority IN ('low','medium','high','critical')) DEFAULT 'medium',
  read_status BOOLEAN DEFAULT FALSE,
  action_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ACTIVITY LOGS --------------------------------------------------------
CREATE TABLE activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id),
  action TEXT NOT NULL,
  target_type TEXT,
  target_id UUID,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- REPUTATION LOGS ------------------------------------------------------
CREATE TABLE reputation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  points INTEGER NOT NULL,
  reason TEXT NOT NULL,
  given_by UUID REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- UPLOAD DAILY LIMITS --------------------------------------------------
CREATE TABLE upload_daily_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  date DATE DEFAULT CURRENT_DATE,
  video_count INTEGER DEFAULT 0,
  image_count INTEGER DEFAULT 0,
  UNIQUE(workspace_id, user_id, date)
);

-- =====================================================================
-- INDEXES
-- =====================================================================

CREATE INDEX idx_tasks_workspace        ON tasks(workspace_id);
CREATE INDEX idx_tasks_status           ON tasks(status);
CREATE INDEX idx_tasks_assigned         ON tasks(assigned_to);
CREATE INDEX idx_tasks_due_date         ON tasks(due_date);
CREATE INDEX idx_tasks_workflow_stage   ON tasks(workflow_stage);
CREATE INDEX idx_notifications_user     ON notifications(user_id);
CREATE INDEX idx_notifications_read     ON notifications(user_id, read_status);
CREATE INDEX idx_activity_workspace     ON activity_logs(workspace_id);
CREATE INDEX idx_uploads_task           ON task_uploads(task_id);
CREATE INDEX idx_uploads_expires        ON task_uploads(expires_at);
CREATE INDEX idx_members_workspace      ON workspace_members(workspace_id);
CREATE INDEX idx_members_user           ON workspace_members(user_id);

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
-- Enable RLS on every table. Tables that don't have an explicit policy
-- below will deny all client access (service role still bypasses RLS).

ALTER TABLE users                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspaces             ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members      ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_invitations  ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_comments          ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_uploads           ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications          ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs          ENABLE ROW LEVEL SECURITY;
ALTER TABLE reputation_logs        ENABLE ROW LEVEL SECURITY;
ALTER TABLE upload_daily_limits    ENABLE ROW LEVEL SECURITY;

-- USERS ----------------------------------------------------------------
CREATE POLICY "Users read own profile" ON users
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users update own profile" ON users
  FOR UPDATE USING (auth.uid() = id);

-- WORKSPACE_MEMBERS ----------------------------------------------------
-- Required so the workspaces / tasks / comments / uploads policies
-- below can resolve their workspace_members subquery as the calling
-- user. Without this row-visibility policy, RLS would deny everything.
CREATE POLICY "Members read own memberships" ON workspace_members
  FOR SELECT USING (user_id = auth.uid());

-- WORKSPACES -----------------------------------------------------------
CREATE POLICY "Members access workspace" ON workspaces
  FOR SELECT USING (
    id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
    )
  );

-- TASKS ----------------------------------------------------------------
CREATE POLICY "Members access tasks" ON tasks
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
    )
  );

-- TASK COMMENTS --------------------------------------------------------
CREATE POLICY "Members access comments" ON task_comments
  FOR ALL USING (
    task_id IN (
      SELECT id FROM tasks WHERE workspace_id IN (
        SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
      )
    )
  );

-- TASK UPLOADS ---------------------------------------------------------
CREATE POLICY "Members access uploads" ON task_uploads
  FOR ALL USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
    )
  );

-- NOTIFICATIONS --------------------------------------------------------
CREATE POLICY "Own notifications" ON notifications
  FOR ALL USING (user_id = auth.uid());

-- =====================================================================
-- FUNCTIONS & TRIGGERS
-- =====================================================================

-- Auto-update updated_at timestamp ------------------------------------
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Calculate progress score --------------------------------------------
-- Weighted score on a 0-80 scale (40 completion / 20 on-time / 20
-- revision-free). Note: the spec leaves out the remaining 20 points so
-- the returned value is bounded by 80, not 100.
CREATE OR REPLACE FUNCTION calculate_progress_score(user_uuid UUID, workspace_uuid UUID)
RETURNS DECIMAL AS $$
DECLARE
  total_tasks INTEGER;
  completed_tasks INTEGER;
  on_time_tasks INTEGER;
  approved_first_try INTEGER;
  revision_tasks INTEGER;
  score DECIMAL;
BEGIN
  SELECT COUNT(*) INTO total_tasks
  FROM tasks
  WHERE assigned_to = user_uuid
    AND workspace_id = workspace_uuid
    AND status != 'cancelled';

  IF total_tasks = 0 THEN RETURN 0; END IF;

  SELECT COUNT(*) INTO completed_tasks
  FROM tasks
  WHERE assigned_to = user_uuid
    AND workspace_id = workspace_uuid
    AND status = 'completed';

  SELECT COUNT(*) INTO on_time_tasks
  FROM tasks
  WHERE assigned_to = user_uuid
    AND workspace_id = workspace_uuid
    AND status = 'completed'
    AND completed_at <= due_date;

  SELECT COUNT(*) INTO revision_tasks
  FROM tasks
  WHERE assigned_to = user_uuid
    AND workspace_id = workspace_uuid
    AND status = 'revision_needed';

  score :=
    (completed_tasks::DECIMAL / total_tasks * 40) +
    (CASE WHEN completed_tasks > 0
      THEN on_time_tasks::DECIMAL / completed_tasks * 20
      ELSE 0 END) +
    (CASE WHEN total_tasks > 0
      THEN (1 - revision_tasks::DECIMAL / total_tasks) * 20
      ELSE 0 END);

  RETURN ROUND(score, 2);
END;
$$ LANGUAGE plpgsql;
