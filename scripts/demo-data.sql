-- Demo content for screenshots and GIFs. Everything is made up.
-- Local development only: the signed-in "teammate" test user owns the demo projects.
-- Run from the repository root (it refuses to run twice):
--   docker compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d shapeup' < scripts/demo-data.sql
BEGIN;

DO $demo$
DECLARE
    owner_user TEXT;
    pilot INT;
    other INT;
    uc INT;
BEGIN
    SELECT id INTO owner_user FROM objects.users WHERE email = 'teammate@example.com';
    IF owner_user IS NULL THEN
        RAISE EXCEPTION 'Sign in once as teammate before loading the demo data';
    END IF;
    IF EXISTS (SELECT 1 FROM objects.projects WHERE name IN ('Parcel Pilot', 'Table Ready', 'Trail Notes')) THEN
        RAISE EXCEPTION 'The demo projects already exist';
    END IF;

    INSERT INTO objects.users (id, email, name) VALUES
        ('demo-ana', 'ana.rivera@example.com', 'Ana Rivera'),
        ('demo-leo', 'leo.park@example.com', 'Leo Park')
    ON CONFLICT (id) DO NOTHING;

    -- ---------------------------------------------------------------- Parcel Pilot: bet, being built
    INSERT INTO objects.projects (name, appetite, problem, solution, rabbit_holes, no_gos, pitch_status)
    VALUES ('Parcel Pilot', INTERVAL '42 days',
        E'Small shops ship parcels with several carriers and track them by hand.\n\n- Customers ask "where is my order?"\n- Staff open one website per carrier\n- Late parcels are noticed too late',
        E'One place to follow every shipment.\n\n1. Register a parcel with its tracking number\n2. See all statuses in one board\n3. Warn the shop and the customer when a parcel is late',
        E'- Carrier APIs differ a lot: start with two carriers behind one interface\n- Do not build a generic rules engine for delays',
        E'- No label printing\n- No billing\n- No native mobile app',
        'BET')
    RETURNING id INTO pilot;

    INSERT INTO objects.project_members (project_id, user_id, role) VALUES
        (pilot, owner_user, 'OWNER'), (pilot, 'demo-ana', 'EDITOR'), (pilot, 'demo-leo', 'EDITOR');

    INSERT INTO objects.use_cases (name, actors, scope, level, flow_preconditions, flow_postconditions,
            flow_brief_course_action, effort_time_hours, project_id, tags)
    VALUES ('Register a shipment', 'Shop clerk', 'Shipments', 'User goal',
        'The clerk is signed in.', 'The shipment is saved and tracked.',
        E'1. The clerk enters the tracking number\n2. System detects the carrier\n3. System saves the shipment',
        24, pilot, '{shipments,carriers}')
    RETURNING id INTO uc;
    INSERT INTO objects.tasks (name, description, progress, color, use_case_id, tags, assignee_id) VALUES
        ('Create the shipment table', 'Migration and repository.', 100, '#3987e5', uc, '{database}', 'demo-ana'),
        ('Build the registration form', 'Tracking number, carrier and customer email.', 100, '#1fb58a', uc, '{ui}', 'demo-leo'),
        ('Detect the carrier from the number', 'One rule per carrier.', 80, '#e8743b', uc, '{carriers,domain}', 'demo-ana'),
        ('Reject duplicated tracking numbers', NULL, 60, '#9a8cf0', uc, '{domain}', owner_user);

    INSERT INTO objects.use_cases (name, actors, scope, level, flow_preconditions, flow_postconditions,
            flow_brief_course_action, effort_time_hours, project_id, tags)
    VALUES ('Follow all shipments on one board', 'Shop clerk, Carrier API', 'Tracking', 'User goal',
        'At least one shipment exists.', 'The board shows the latest status of each shipment.',
        E'1. The clerk opens the board\n2. System shows shipments grouped by status\n3. The clerk filters by carrier',
        40, pilot, '{tracking,ui}')
    RETURNING id INTO uc;
    INSERT INTO objects.tasks (name, description, progress, color, use_case_id, tags, assignee_id) VALUES
        ('Define the carrier port', 'One interface, two adapters.', 100, '#d9a21b', uc, '{architecture}', 'demo-ana'),
        ('Poll the first carrier', NULL, 70, '#4cb8e0', uc, '{carriers}', 'demo-leo'),
        ('Poll the second carrier', 'Their sandbox is slow.', 35, '#ef6f6c', uc, '{carriers}', 'demo-leo'),
        ('Design the status board', NULL, 55, '#e06c9f', uc, '{ui}', owner_user),
        ('Filter by carrier and status', NULL, 10, '#8cc152', uc, '{ui}', NULL);

    INSERT INTO objects.use_cases (name, actors, scope, level, flow_preconditions, flow_postconditions,
            flow_brief_course_action, effort_time_hours, project_id, tags)
    VALUES ('Warn about a late parcel', 'Scheduler, Customer', 'Notifications', 'Subfunction',
        'A shipment has an expected delivery date.', 'The shop and the customer are warned once.',
        E'1. The scheduler finds overdue shipments\n2. System sends the warning\n3. System records that it was sent',
        16, pilot, '{notifications}')
    RETURNING id INTO uc;
    INSERT INTO objects.tasks (name, description, progress, color, use_case_id, tags, assignee_id) VALUES
        ('Find overdue shipments', NULL, 45, '#b66dd9', uc, '{domain}', 'demo-ana'),
        ('Write the email template', NULL, 20, '#5fd3b0', uc, '{notifications}', owner_user),
        ('Never warn twice', 'Keep a record of what was sent.', 0, '#f0903c', uc, '{notifications,domain}', NULL);

    INSERT INTO objects.adrs (project_id, number, title, status, decided_on, context, decision, consequences) VALUES
        (pilot, 1, 'Hide each carrier behind one port', 'ACCEPTED', CURRENT_DATE - 14,
         'Every carrier has its own API and status names.',
         'The domain defines one CarrierPort; each carrier gets an adapter.',
         'Adding a carrier does not touch the domain.'),
        (pilot, 2, 'Poll carriers instead of webhooks', 'PROPOSED', CURRENT_DATE - 3,
         'Only one of the two carriers offers webhooks.',
         'Poll both every 15 minutes.',
         'Statuses can be up to 15 minutes old.');

    -- ---------------------------------------------------------------- Other states, for the project list
    INSERT INTO objects.projects (name, appetite, problem, solution, rabbit_holes, no_gos, pitch_status)
    VALUES ('Table Ready', INTERVAL '14 days',
        'Walk-in guests leave because nobody can tell them how long the wait is.',
        'A digital waiting list that texts the guest when the table is ready.',
        'Estimating wait times: start with a fixed average per table size.',
        'No reservations and no payments.', 'PITCHED')
    RETURNING id INTO other;
    INSERT INTO objects.project_members (project_id, user_id, role) VALUES (other, owner_user, 'OWNER');

    INSERT INTO objects.projects (name, appetite, problem, pitch_status)
    VALUES ('Trail Notes', INTERVAL '28 days', 'Hikers lose their notes about routes once they are offline.', 'SHAPING')
    RETURNING id INTO other;
    INSERT INTO objects.project_members (project_id, user_id, role) VALUES (other, owner_user, 'OWNER');
END
$demo$;

COMMIT;
