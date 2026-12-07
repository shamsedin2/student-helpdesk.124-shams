// Adds demo accounts and realistic sample tickets, useful for testing and for the final presentation.
//   npm run db:seed
// Runs only once: if the demo student already exists, it does nothing.
const bcrypt = require('bcryptjs');
const db = require('./db');
const migrate = require('./migrate');

const DEMO_PASSWORD = 'Password123';

const people = {
  maria: { name: 'Maria Lopez', email: 'student@helpdesk.local', role: 'student', phone: '(215) 555-0142' },
  jamal: { name: 'Jamal Carter', email: 'jamal@helpdesk.local', role: 'student', phone: '(215) 555-0177' },
  emily: { name: 'Emily Nguyen', email: 'emily@helpdesk.local', role: 'student', phone: null },
  kevin: { name: 'Kevin Brooks', email: 'kevin@helpdesk.local', role: 'student', phone: '(267) 555-0110' },
  sara: { name: 'Sara Patel', email: 'tech@helpdesk.local', role: 'technician', phone: '(215) 555-0100' },
  david: { name: 'David Kim', email: 'david.tech@helpdesk.local', role: 'technician', phone: '(215) 555-0101' },
};

// [student, title, category, priority, status, tech, daysAgo, hoursToResolve, location, description, conversation]
const tickets = [
  ['maria', 'Laptop will not connect to campus Wi-Fi', 'Wi-Fi/Internet', 'High', 'In Progress', 'sara', 1, null, 'Library, 2nd floor',
    'My Windows laptop says "Can\'t connect to this network" when I try to join the campus Wi-Fi. My phone connects fine. I have an assignment due tonight.',
    [['sara', 'Hi Maria, thanks for the details. Could you try forgetting the network and joining again? If that fails, please tell me your laptop model.'],
     ['maria', 'I tried forgetting it and it still fails. It is a Dell Inspiron 15.']]],
  ['maria', 'Forgot my password after spring break', 'Password/Account', 'Medium', 'Closed', 'david', 21, 3, null,
    'I cannot remember my campus password and the reset page says my recovery email is not set.',
    [['david', 'I verified your identity and sent a temporary password to your phone. Please change it when you sign in.'],
     ['maria', 'It worked, thank you!']]],
  ['maria', 'Printer in Education Center prints blank pages', 'Printer', 'Low', 'Resolved', 'sara', 4, 20, 'Education Center lobby',
    'Every page from the lobby printer comes out blank. I tried twice.',
    [['sara', 'The toner cartridge was empty. I replaced it. Can you try printing again and confirm?']]],
  ['maria', 'Need Microsoft Office on my new laptop', 'Software', 'Low', 'Open', null, 0, null, null,
    'I just got a new MacBook and need Word and PowerPoint for my classes. How do I get them?', []],
  ['jamal', 'Projector not working in room 210', 'Classroom Technology', 'Urgent', 'In Progress', 'david', 0, null, 'Science Building, Room 210',
    'The projector shows "No Signal" and our class presentation starts in 20 minutes. We tried two laptops.',
    [['david', 'On my way now.']]],
  ['jamal', 'Outlook keeps asking for my password', 'Email', 'Medium', 'Waiting for Student', 'sara', 3, null, null,
    'Outlook on my phone pops up a password box every few minutes even though the password is correct.',
    [['sara', 'Did you change your password recently? Please remove the account from Outlook and add it again, then let me know if it still happens.']]],
  ['jamal', 'Cracked laptop screen', 'Computer Hardware', 'High', 'Open', null, 1, null, null,
    'I dropped my laptop and the screen is cracked across the middle. Can IT repair it or lend me a loaner?', []],
  ['emily', 'Wi-Fi drops every few minutes in residence hall', 'Wi-Fi/Internet', 'High', 'Open', null, 0, null, 'Residence hall, 3rd floor',
    'The Wi-Fi keeps disconnecting every 5 to 10 minutes in my room. Several people on my floor have the same problem.', []],
  ['emily', 'Cannot install statistics software', 'Software', 'Medium', 'Resolved', 'david', 9, 30, null,
    'The installer for the statistics software stops at 90% with an error code.',
    [['david', 'The installer needed admin rights. I sent you a link to the campus software center version which installs correctly.']]],
  ['emily', 'Locked out of student portal', 'Password/Account', 'High', 'Closed', 'sara', 30, 1, null,
    'My account says it is locked after I typed my password wrong.',
    [['sara', 'Your account is unlocked now. Accounts also unlock themselves after 30 minutes.']]],
  ['kevin', 'Email not syncing on iPhone', 'Email', 'Low', 'Closed', 'david', 40, 26, null,
    'New emails do not show up on my iPhone Mail app.', []],
  ['kevin', 'Classroom microphone not working', 'Classroom Technology', 'Medium', 'Closed', 'sara', 15, 5, 'Main Building, Room 105',
    'The wireless microphone in room 105 has no sound.', []],
  ['kevin', 'Printer says out of paper but it is full', 'Printer', 'Low', 'Closed', 'david', 33, 48, 'Library, 1st floor',
    'The library printer says tray 2 is empty, but it is full of paper.', []],
  ['kevin', 'Laptop battery drains very fast', 'Computer Hardware', 'Medium', 'Waiting for Student', 'david', 6, null, null,
    'My laptop battery goes from 100% to 0% in about an hour.',
    [['david', 'Could you bring the laptop to the help desk this week so we can run a battery test?']]],
  ['maria', 'Zoom audio not working in class', 'Software', 'Medium', 'Closed', 'sara', 50, 4, null,
    'Other people in my Zoom class cannot hear me.', []],
  ['jamal', 'Need access to the engineering lab computers', 'Password/Account', 'Low', 'Closed', 'sara', 55, 70, null,
    'My account does not work on the engineering lab computers.', []],
  ['emily', 'Campus Wi-Fi outage in library', 'Wi-Fi/Internet', 'Urgent', 'Closed', 'david', 25, 2, 'Library',
    'Nobody in the library can connect to Wi-Fi right now.', []],
  ['kevin', 'Smart board pen not responding', 'Classroom Technology', 'Low', 'Resolved', 'sara', 2, 22, 'Main Building, Room 112',
    'The smart board pen does not write anything on the screen.', []],
  ['maria', 'Antivirus warning on lab computer', 'Software', 'High', 'Closed', 'david', 12, 6, 'Computer Lab B',
    'A pop-up on lab computer #14 says a virus was found.', []],
  ['jamal', 'Phone will not join the guest network', 'Wi-Fi/Internet', 'Low', 'Closed', 'sara', 60, 10, null,
    'My Android phone cannot join the guest Wi-Fi for visitors.', []],
  ['emily', 'Keyboard missing keys on lab PC', 'Computer Hardware', 'Low', 'Open', null, 2, null, 'Computer Lab A, PC 7',
    'The keyboard on PC 7 is missing the E and R keys.', []],
  ['kevin', 'Other: request for second monitor', 'Other', 'Low', 'Closed', 'david', 45, 96, null,
    'Is it possible to borrow a second monitor for my senior project?', []],
];

async function seed() {
  await migrate();

  const { rowCount } = await db.query('SELECT 1 FROM users WHERE email = $1', [people.maria.email]);
  if (rowCount) {
    console.log('Demo data already exists. Nothing to do.');
    return;
  }

  const hash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const ids = {};
  for (const [key, p] of Object.entries(people)) {
    const { rows } = await db.query(
      `INSERT INTO users (name, email, password_hash, role, phone, created_at)
       VALUES ($1, $2, $3, $4, $5, NOW() - INTERVAL '70 days') RETURNING user_id`,
      [p.name, p.email, hash, p.role, p.phone]
    );
    ids[key] = rows[0].user_id;
  }

  const { rows: cats } = await db.query('SELECT category_id, category_name FROM categories');
  const catId = Object.fromEntries(cats.map((c) => [c.category_name, c.category_id]));
  const HOUR = 3600 * 1000;

  for (const [student, title, category, priority, status, tech, daysAgo, hoursToResolve, location, description, convo] of tickets) {
    const created = new Date(Date.now() - daysAgo * 24 * HOUR - (2 + Math.random() * 6) * HOUR);
    const resolved = hoursToResolve != null ? new Date(created.getTime() + hoursToResolve * HOUR) : null;
    const closed = status === 'Closed' ? new Date(resolved.getTime() + 12 * HOUR) : null;
    const last = closed || resolved || new Date(created.getTime() + HOUR * (convo.length + 1));

    const { rows } = await db.query(
      `INSERT INTO tickets (user_id, title, description, category_id, priority, status, location,
                            assigned_technician_id, created_at, updated_at, resolved_at, closed_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING ticket_id`,
      [ids[student], title, description, catId[category], priority, status, location,
        tech ? ids[tech] : null, created, last > new Date() ? new Date() : last, resolved, closed]
    );
    const tid = rows[0].ticket_id;
    const hist = (by, field, oldV, newV, at) => db.query(
      `INSERT INTO ticket_history (ticket_id, changed_by, field_changed, old_value, new_value, changed_at)
       VALUES ($1,$2,$3,$4,$5,$6)`, [tid, by, field, oldV, newV, at]);

    await hist(ids[student], 'created', null, 'Open', created);
    const t1 = new Date(created.getTime() + 0.5 * HOUR);
    if (tech) await hist(ids[tech], 'assigned', null, people[tech].name, t1);
    if (status !== 'Open') await hist(ids[tech], 'status', 'Open', 'In Progress', t1);
    if (status === 'Waiting for Student') await hist(ids[tech], 'status', 'In Progress', 'Waiting for Student', new Date(t1.getTime() + HOUR));
    if (resolved) await hist(ids[tech], 'status', 'In Progress', 'Resolved', resolved);
    if (closed) await hist(ids[student], 'status', 'Resolved', 'Closed', closed);

    let at = created.getTime() + 0.6 * HOUR;
    for (const [who, text] of convo) {
      at += 0.4 * HOUR;
      await db.query(
        'INSERT INTO comments (ticket_id, user_id, comment_text, created_at) VALUES ($1,$2,$3,$4)',
        [tid, ids[who], text, new Date(Math.min(at, Date.now()))]
      );
    }
  }

  console.log(`✔ Demo data added: ${Object.keys(people).length} users, ${tickets.length} tickets`);
  console.log(`  Demo student:    ${people.maria.email} / ${DEMO_PASSWORD}`);
  console.log(`  Demo technician: ${people.sara.email} / ${DEMO_PASSWORD}`);
}

// When the app starts online, demo data is added only if the SEED_DEMO=true setting is present.
if (process.argv.includes('--only-if-enabled') && process.env.SEED_DEMO !== 'true') {
  db.pool.end();
} else seed()
  .then(() => db.pool.end())
  .catch((err) => { console.error('Seeding failed:', err); process.exit(1); });
