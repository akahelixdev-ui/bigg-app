
CREATE TYPE public.app_role AS ENUM ('admin','reviewer','researcher');
CREATE TYPE public.proposal_status AS ENUM ('draft','submitted','under_review','revision_requested','approved','rejected','withdrawn');
CREATE TYPE public.project_status AS ENUM ('active','on_hold','completed');

-- profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  full_name text NOT NULL DEFAULT '',
  title text, department text, institution text, country text, phone text, orcid text, bio text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- roles
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
CREATE INDEX user_roles_user_idx ON public.user_roles(user_id);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE POLICY "own roles or admin" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

CREATE POLICY "read own profile or staff" ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'reviewer'));
CREATE POLICY "insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
CREATE POLICY "update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- signup trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''))
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'researcher') ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- proposals
CREATE SEQUENCE public.proposal_ref_seq START 1001;
CREATE TABLE public.proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE DEFAULT ('BIGG-' || to_char(now(),'YYYY') || '-' || nextval('public.proposal_ref_seq')),
  researcher_id uuid NOT NULL,
  status public.proposal_status NOT NULL DEFAULT 'draft',
  applicant jsonb NOT NULL DEFAULT '{}'::jsonb,
  affiliation jsonb NOT NULL DEFAULT '{}'::jsonb,
  title text NOT NULL DEFAULT '',
  category text,
  summary text,
  objectives text,
  methodology text,
  budget_amount numeric(14,2),
  budget_currency text NOT NULL DEFAULT 'BDT',
  budget_notes text,
  duration_months integer,
  start_date date,
  timeline_notes text,
  current_step integer NOT NULL DEFAULT 0,
  revision_note text,
  revision_response text,
  decision_note text,
  submitted_at timestamptz,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX proposals_researcher_idx ON public.proposals(researcher_id);
CREATE INDEX proposals_status_idx ON public.proposals(status);
GRANT SELECT, INSERT, DELETE ON public.proposals TO authenticated;
GRANT UPDATE (applicant, affiliation, title, category, summary, objectives, methodology, budget_amount, budget_currency, budget_notes, duration_months, start_date, timeline_notes, current_step, revision_response, updated_at) ON public.proposals TO authenticated;
GRANT ALL ON public.proposals TO service_role;
ALTER TABLE public.proposals ENABLE ROW LEVEL SECURITY;

-- reviewer assignments
CREATE TABLE public.reviewer_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id uuid NOT NULL REFERENCES public.proposals(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL,
  assigned_by uuid,
  status text NOT NULL DEFAULT 'pending',
  recommendation text,
  comments text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (proposal_id, reviewer_id)
);
CREATE INDEX ra_proposal_idx ON public.reviewer_assignments(proposal_id);
CREATE INDEX ra_reviewer_idx ON public.reviewer_assignments(reviewer_id);
GRANT SELECT ON public.reviewer_assignments TO authenticated;
GRANT ALL ON public.reviewer_assignments TO service_role;
ALTER TABLE public.reviewer_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin or own reviewer" ON public.reviewer_assignments FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR reviewer_id = auth.uid());

CREATE OR REPLACE FUNCTION public.is_assigned_reviewer(_proposal uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.reviewer_assignments WHERE proposal_id = _proposal AND reviewer_id = auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.is_assigned_reviewer(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_assigned_reviewer(uuid) TO authenticated;

CREATE POLICY "read proposals" ON public.proposals FOR SELECT TO authenticated
  USING (researcher_id = auth.uid() OR public.has_role(auth.uid(),'admin') OR public.is_assigned_reviewer(id));
CREATE POLICY "create own draft" ON public.proposals FOR INSERT TO authenticated
  WITH CHECK (researcher_id = auth.uid() AND status = 'draft');
CREATE POLICY "edit own editable" ON public.proposals FOR UPDATE TO authenticated
  USING (researcher_id = auth.uid() AND status IN ('draft','revision_requested'))
  WITH CHECK (researcher_id = auth.uid());
CREATE POLICY "delete own draft" ON public.proposals FOR DELETE TO authenticated
  USING (researcher_id = auth.uid() AND status = 'draft');

-- documents
CREATE TABLE public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id uuid REFERENCES public.proposals(id) ON DELETE CASCADE,
  project_id uuid,
  owner_id uuid NOT NULL,
  uploaded_by uuid NOT NULL,
  kind text NOT NULL DEFAULT 'supporting',
  name text NOT NULL,
  storage_path text NOT NULL UNIQUE,
  size_bytes bigint,
  mime_type text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX documents_proposal_idx ON public.documents(proposal_id);
CREATE INDEX documents_project_idx ON public.documents(project_id);
CREATE INDEX documents_owner_idx ON public.documents(owner_id);
GRANT SELECT, INSERT, DELETE ON public.documents TO authenticated;
GRANT ALL ON public.documents TO service_role;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read documents" ON public.documents FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(),'admin') OR (proposal_id IS NOT NULL AND public.is_assigned_reviewer(proposal_id)));
CREATE POLICY "insert documents" ON public.documents FOR INSERT TO authenticated
  WITH CHECK (uploaded_by = auth.uid() AND (owner_id = auth.uid() OR public.has_role(auth.uid(),'admin')));
CREATE POLICY "delete documents" ON public.documents FOR DELETE TO authenticated
  USING (uploaded_by = auth.uid() OR public.has_role(auth.uid(),'admin'));

-- projects
CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id uuid UNIQUE REFERENCES public.proposals(id) ON DELETE SET NULL,
  researcher_id uuid NOT NULL,
  title text NOT NULL,
  status public.project_status NOT NULL DEFAULT 'active',
  progress integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  start_date date,
  end_date date,
  latest_update text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX projects_researcher_idx ON public.projects(researcher_id);
GRANT SELECT, UPDATE ON public.projects TO authenticated;
GRANT ALL ON public.projects TO service_role;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read projects" ON public.projects FOR SELECT TO authenticated
  USING (researcher_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "admin updates projects" ON public.projects FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
ALTER TABLE public.documents ADD CONSTRAINT documents_project_fk FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE;

-- messages (one conversation per researcher with the BIGG team)
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  researcher_id uuid NOT NULL,
  sender_id uuid NOT NULL,
  proposal_id uuid REFERENCES public.proposals(id) ON DELETE SET NULL,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 5000),
  read_by_researcher boolean NOT NULL DEFAULT false,
  read_by_staff boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_researcher_idx ON public.messages(researcher_id, created_at);
CREATE INDEX messages_proposal_idx ON public.messages(proposal_id);
GRANT SELECT, INSERT ON public.messages TO authenticated;
GRANT UPDATE (read_by_researcher, read_by_staff) ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read messages" ON public.messages FOR SELECT TO authenticated
  USING (researcher_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "send messages" ON public.messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND (researcher_id = auth.uid() OR public.has_role(auth.uid(),'admin')));
CREATE POLICY "mark read" ON public.messages FOR UPDATE TO authenticated
  USING (researcher_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

-- notifications
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON public.notifications(user_id, created_at DESC);
GRANT SELECT, DELETE ON public.notifications TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own notifications" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "update own notifications" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "delete own notifications" ON public.notifications FOR DELETE TO authenticated USING (user_id = auth.uid());

-- audit log
CREATE TABLE public.audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_entity_idx ON public.audit_logs(entity, entity_id);
CREATE INDEX audit_created_idx ON public.audit_logs(created_at DESC);
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read audit" ON public.audit_logs FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

-- helpers
CREATE OR REPLACE FUNCTION public.log_action(_action text, _entity text, _id uuid, _details jsonb DEFAULT '{}'::jsonb)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.audit_logs(actor_id, action, entity, entity_id, details) VALUES (auth.uid(), _action, _entity, _id, COALESCE(_details,'{}'::jsonb));
$$;
REVOKE EXECUTE ON FUNCTION public.log_action(text,text,uuid,jsonb) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify(_user uuid, _title text, _body text, _link text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications(user_id, title, body, link) VALUES (_user, _title, _body, _link);
$$;
REVOKE EXECUTE ON FUNCTION public.notify(uuid,text,text,text) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_admins(_title text, _body text, _link text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.notifications(user_id, title, body, link)
  SELECT user_id, _title, _body, _link FROM public.user_roles WHERE role = 'admin';
$$;
REVOKE EXECUTE ON FUNCTION public.notify_admins(text,text,text) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
CREATE TRIGGER proposals_touch BEFORE UPDATE ON public.proposals FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER projects_touch BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER profiles_touch BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- audit triggers for documents & projects & proposal creation
CREATE OR REPLACE FUNCTION public.audit_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.audit_logs(actor_id, action, entity, entity_id, details) VALUES (auth.uid(), lower(TG_OP), TG_TABLE_NAME, OLD.id, jsonb_build_object('name', to_jsonb(OLD)->>'name', 'title', to_jsonb(OLD)->>'title'));
    RETURN OLD;
  END IF;
  INSERT INTO public.audit_logs(actor_id, action, entity, entity_id, details) VALUES (auth.uid(), lower(TG_OP), TG_TABLE_NAME, NEW.id, jsonb_build_object('name', to_jsonb(NEW)->>'name', 'title', to_jsonb(NEW)->>'title'));
  RETURN NEW;
END $$;
CREATE TRIGGER documents_audit AFTER INSERT OR DELETE ON public.documents FOR EACH ROW EXECUTE FUNCTION public.audit_row();
CREATE TRIGGER projects_audit AFTER UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.audit_row();
CREATE TRIGGER proposals_audit AFTER INSERT OR DELETE ON public.proposals FOR EACH ROW EXECUTE FUNCTION public.audit_row();

-- lifecycle RPCs
CREATE OR REPLACE FUNCTION public.submit_proposal(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.proposals;
BEGIN
  SELECT * INTO p FROM public.proposals WHERE id = _id FOR UPDATE;
  IF p.id IS NULL OR p.researcher_id <> auth.uid() THEN RAISE EXCEPTION 'Proposal not found'; END IF;
  IF p.status NOT IN ('draft','revision_requested') THEN RAISE EXCEPTION 'This proposal cannot be submitted in its current state'; END IF;
  IF length(trim(p.title)) < 5 OR p.category IS NULL OR coalesce(length(p.objectives),0) < 20 OR coalesce(length(p.methodology),0) < 20 THEN
    RAISE EXCEPTION 'Please complete all required sections before submitting';
  END IF;
  IF p.status = 'revision_requested' AND coalesce(length(trim(p.revision_response)),0) < 5 THEN
    RAISE EXCEPTION 'Please describe how you addressed the requested revisions';
  END IF;
  UPDATE public.proposals SET status = 'submitted', submitted_at = now() WHERE id = _id;
  PERFORM public.log_action(CASE WHEN p.status = 'draft' THEN 'submitted' ELSE 'resubmitted' END, 'proposals', _id, jsonb_build_object('title', p.title));
  PERFORM public.notify(p.researcher_id, 'Proposal submitted', p.reference || ' — ' || p.title || ' was received.', '/portal/applications/' || _id);
  PERFORM public.notify_admins(CASE WHEN p.status = 'draft' THEN 'New proposal submitted' ELSE 'Revised proposal resubmitted' END, p.reference || ' — ' || p.title, '/admin/applications/' || _id);
END $$;
REVOKE EXECUTE ON FUNCTION public.submit_proposal(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.submit_proposal(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.withdraw_proposal(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.proposals;
BEGIN
  SELECT * INTO p FROM public.proposals WHERE id = _id FOR UPDATE;
  IF p.id IS NULL OR p.researcher_id <> auth.uid() THEN RAISE EXCEPTION 'Proposal not found'; END IF;
  IF p.status NOT IN ('submitted','under_review','revision_requested') THEN RAISE EXCEPTION 'This proposal cannot be withdrawn'; END IF;
  UPDATE public.proposals SET status = 'withdrawn' WHERE id = _id;
  PERFORM public.log_action('withdrawn', 'proposals', _id, '{}'::jsonb);
  PERFORM public.notify_admins('Proposal withdrawn', p.reference || ' — ' || p.title, '/admin/applications/' || _id);
END $$;
REVOKE EXECUTE ON FUNCTION public.withdraw_proposal(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.withdraw_proposal(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_transition(_id uuid, _to public.proposal_status, _note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.proposals; ok boolean;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Not authorised'; END IF;
  SELECT * INTO p FROM public.proposals WHERE id = _id FOR UPDATE;
  IF p.id IS NULL THEN RAISE EXCEPTION 'Proposal not found'; END IF;
  ok := (p.status = 'submitted' AND _to IN ('under_review','revision_requested','approved','rejected'))
     OR (p.status = 'under_review' AND _to IN ('revision_requested','approved','rejected'));
  IF NOT ok THEN RAISE EXCEPTION 'Cannot move a % proposal to %', p.status, _to; END IF;
  IF _to IN ('revision_requested','rejected') AND coalesce(length(trim(_note)),0) < 5 THEN
    RAISE EXCEPTION 'Please add a note for the researcher';
  END IF;
  UPDATE public.proposals SET status = _to,
    revision_note = CASE WHEN _to = 'revision_requested' THEN _note ELSE revision_note END,
    revision_response = CASE WHEN _to = 'revision_requested' THEN NULL ELSE revision_response END,
    decision_note = CASE WHEN _to IN ('approved','rejected') THEN _note ELSE decision_note END,
    decided_at = CASE WHEN _to IN ('approved','rejected') THEN now() ELSE decided_at END
  WHERE id = _id;
  IF _to = 'approved' THEN
    INSERT INTO public.projects(proposal_id, researcher_id, title, start_date, end_date)
    VALUES (p.id, p.researcher_id, p.title, COALESCE(p.start_date, current_date),
            COALESCE(p.start_date, current_date) + make_interval(months => COALESCE(p.duration_months, 12)))
    ON CONFLICT (proposal_id) DO NOTHING;
  END IF;
  PERFORM public.log_action(_to::text, 'proposals', _id, jsonb_build_object('from', p.status, 'note', _note));
  PERFORM public.notify(p.researcher_id,
    CASE _to WHEN 'under_review' THEN 'Proposal under review' WHEN 'revision_requested' THEN 'Revision requested'
             WHEN 'approved' THEN 'Proposal approved' ELSE 'Proposal decision' END,
    p.reference || ' — ' || p.title, '/portal/applications/' || _id);
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_transition(uuid, public.proposal_status, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_transition(uuid, public.proposal_status, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.assign_reviewer(_proposal uuid, _reviewer uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.proposals;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Not authorised'; END IF;
  IF NOT public.has_role(_reviewer,'reviewer') THEN RAISE EXCEPTION 'That person is not a scientific reviewer'; END IF;
  SELECT * INTO p FROM public.proposals WHERE id = _proposal;
  IF p.status NOT IN ('submitted','under_review') THEN RAISE EXCEPTION 'Reviewers can only be assigned to submitted proposals'; END IF;
  INSERT INTO public.reviewer_assignments(proposal_id, reviewer_id, assigned_by) VALUES (_proposal, _reviewer, auth.uid());
  IF p.status = 'submitted' THEN UPDATE public.proposals SET status = 'under_review' WHERE id = _proposal;
    PERFORM public.notify(p.researcher_id, 'Proposal under review', p.reference || ' — ' || p.title, '/portal/applications/' || _proposal);
  END IF;
  PERFORM public.log_action('reviewer_assigned', 'proposals', _proposal, jsonb_build_object('reviewer', _reviewer));
  PERFORM public.notify(_reviewer, 'New review assignment', p.reference || ' — ' || p.title, '/admin/applications/' || _proposal);
END $$;
REVOKE EXECUTE ON FUNCTION public.assign_reviewer(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.assign_reviewer(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.unassign_reviewer(_assignment uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.reviewer_assignments;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Not authorised'; END IF;
  DELETE FROM public.reviewer_assignments WHERE id = _assignment RETURNING * INTO a;
  PERFORM public.log_action('reviewer_unassigned', 'proposals', a.proposal_id, jsonb_build_object('reviewer', a.reviewer_id));
END $$;
REVOKE EXECUTE ON FUNCTION public.unassign_reviewer(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.unassign_reviewer(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_review(_assignment uuid, _recommendation text, _comments text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.reviewer_assignments;
BEGIN
  SELECT * INTO a FROM public.reviewer_assignments WHERE id = _assignment;
  IF a.id IS NULL OR a.reviewer_id <> auth.uid() THEN RAISE EXCEPTION 'Assignment not found'; END IF;
  IF _recommendation NOT IN ('approve','revise','reject') THEN RAISE EXCEPTION 'Invalid recommendation'; END IF;
  IF coalesce(length(trim(_comments)),0) < 10 THEN RAISE EXCEPTION 'Please add review comments'; END IF;
  UPDATE public.reviewer_assignments SET status = 'completed', recommendation = _recommendation, comments = _comments, completed_at = now() WHERE id = _assignment;
  PERFORM public.log_action('review_submitted', 'proposals', a.proposal_id, jsonb_build_object('recommendation', _recommendation));
  PERFORM public.notify_admins('Review submitted', 'A reviewer recommended: ' || _recommendation, '/admin/applications/' || a.proposal_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.submit_review(uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.submit_review(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_user_role(_user uuid, _role public.app_role, _grant boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Not authorised'; END IF;
  IF _grant THEN
    INSERT INTO public.user_roles(user_id, role) VALUES (_user, _role) ON CONFLICT DO NOTHING;
  ELSE
    IF _role = 'admin' AND _user = auth.uid() THEN RAISE EXCEPTION 'You cannot remove your own admin access'; END IF;
    DELETE FROM public.user_roles WHERE user_id = _user AND role = _role;
  END IF;
  PERFORM public.log_action(CASE WHEN _grant THEN 'role_granted' ELSE 'role_revoked' END, 'user_roles', _user, jsonb_build_object('role', _role));
  PERFORM public.notify(_user, CASE WHEN _grant THEN 'Access granted' ELSE 'Access changed' END, 'Role: ' || _role::text, NULL);
END $$;
REVOKE EXECUTE ON FUNCTION public.set_user_role(uuid, public.app_role, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_user_role(uuid, public.app_role, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_first_admin()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  LOCK TABLE public.user_roles IN EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN RAISE EXCEPTION 'An administrator already exists'; END IF;
  INSERT INTO public.user_roles(user_id, role) VALUES (auth.uid(), 'admin');
  PERFORM public.log_action('first_admin_claimed', 'user_roles', auth.uid(), '{}'::jsonb);
END $$;
REVOKE EXECUTE ON FUNCTION public.claim_first_admin() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_first_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_exists()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin')
$$;
REVOKE EXECUTE ON FUNCTION public.admin_exists() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_exists() TO authenticated;

-- notify on new message
CREATE OR REPLACE FUNCTION public.on_message() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.sender_id = NEW.researcher_id THEN
    PERFORM public.notify_admins('New message from researcher', left(NEW.body, 120), '/admin/messages?r=' || NEW.researcher_id);
  ELSE
    PERFORM public.notify(NEW.researcher_id, 'New message from BIGG', left(NEW.body, 120), '/portal/messages');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER messages_notify AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.on_message();
