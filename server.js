const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'healthcore_secret_key_change_in_prod';

app.use(cors());
app.use(express.json());

// ─── In-Memory Database ────────────────────────────────────────────────────────
// In production, replace with a real DB (PostgreSQL, MongoDB, etc.)

const db = {
  users: [
    {
      id: 'u1',
      name: 'John Patient',
      email: 'patient@demo.com',
      password: bcrypt.hashSync('patient123', 10),
      role: 'patient',
      avatar: 'JP',
    },
    {
      id: 'u2',
      name: 'Dr. Priya Sharma',
      email: 'staff@demo.com',
      password: bcrypt.hashSync('staff123', 10),
      role: 'staff',
      avatar: 'PS',
      specialty: 'Cardiologist',
    },
    {
      id: 'u3',
      name: 'Admin User',
      email: 'admin@demo.com',
      password: bcrypt.hashSync('admin123', 10),
      role: 'admin',
      avatar: 'AU',
    },
  ],

  doctors: [
    { id: 'd1', name: 'Dr. Priya Sharma', specialty: 'Cardiologist', available: true },
    { id: 'd2', name: 'Dr. Kiran Mehta', specialty: 'Dermatologist', available: true },
    { id: 'd3', name: 'Dr. Arvind Nair', specialty: 'Orthopedic', available: false },
    { id: 'd4', name: 'Dr. Sujata Rao', specialty: 'Neurologist', available: true },
  ],

  appointments: [
    {
      id: 'A-1042',
      patientId: 'u1',
      doctorId: 'd1',
      date: '2026-04-10',
      time: '10:00 AM',
      type: 'In-Person Consultation',
      reason: 'Routine checkup',
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    },
  ],

  notifications: [
    { id: 'n1', userId: 'u1', message: 'Emergency SOS received from Ward 3', time: '2 min ago', read: false },
    { id: 'n2', userId: 'u1', message: 'Appointment #A-1042 confirmed by Dr. Sharma', time: '15 min ago', read: false },
    { id: 'n3', userId: 'u1', message: 'Prescription renewal reminder: Metformin', time: '1 hr ago', read: false },
    { id: 'n4', userId: 'u1', message: 'Your appointment is tomorrow at 10:00 AM', time: '3 hrs ago', read: true },
  ],

  prescriptions: [
    {
      id: 'rx1',
      patientId: 'u1',
      doctorId: 'd1',
      medication: 'Metformin',
      dosage: '500mg',
      frequency: 'Twice daily',
      duration: '30 days',
      notes: 'Take with meals',
      issuedAt: '2026-03-01',
      renewalDue: '2026-04-06',
    },
    {
      id: 'rx2',
      patientId: 'u1',
      doctorId: 'd4',
      medication: 'Aspirin',
      dosage: '75mg',
      frequency: 'Once daily',
      duration: 'Ongoing',
      notes: 'Take after breakfast',
      issuedAt: '2026-02-15',
      renewalDue: '2026-05-15',
    },
  ],

  emergencies: [],

  chatHistory: {},
};

// ─── Middleware ─────────────────────────────────────────────────────────────────

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>
  if (!token) return res.status(401).json({ error: 'Access token required' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Access restricted to: ${roles.join(', ')}` });
    }
    next();
  };
}

// ─── Auth Routes ────────────────────────────────────────────────────────────────

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  const { email, password, role } = req.body;

  if (!email || !password || !role) {
    return res.status(400).json({ error: 'Email, password and role are required' });
  }

  const user = db.users.find(u => u.email === email && u.role === role);
  if (!user) return res.status(401).json({ error: 'Invalid credentials or role mismatch' });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  const token = jwt.sign(
    { id: user.id, name: user.name, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '8h' }
  );

  res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, avatar: user.avatar },
  });
});

// GET /api/auth/me
app.get('/api/auth/me', authenticateToken, (req, res) => {
  const user = db.users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const { password, ...safeUser } = user;
  res.json(safeUser);
});

// ─── Notifications ──────────────────────────────────────────────────────────────

// GET /api/notifications
app.get('/api/notifications', authenticateToken, (req, res) => {
  const notes = db.notifications.filter(n => n.userId === req.user.id);
  res.json({ notifications: notes, unreadCount: notes.filter(n => !n.read).length });
});

// PATCH /api/notifications/:id/read
app.patch('/api/notifications/:id/read', authenticateToken, (req, res) => {
  const note = db.notifications.find(n => n.id === req.params.id && n.userId === req.user.id);
  if (!note) return res.status(404).json({ error: 'Notification not found' });
  note.read = true;
  res.json({ success: true, notification: note });
});

// PATCH /api/notifications/read-all
app.patch('/api/notifications/read-all', authenticateToken, (req, res) => {
  db.notifications
    .filter(n => n.userId === req.user.id)
    .forEach(n => (n.read = true));
  res.json({ success: true });
});

// ─── Doctors ────────────────────────────────────────────────────────────────────

// GET /api/doctors
app.get('/api/doctors', authenticateToken, (req, res) => {
  res.json({ doctors: db.doctors });
});

// ─── Appointments ───────────────────────────────────────────────────────────────

// GET /api/appointments  (patient sees own; staff/admin sees all)
app.get('/api/appointments', authenticateToken, (req, res) => {
  let appts;
  if (req.user.role === 'patient') {
    appts = db.appointments.filter(a => a.patientId === req.user.id);
  } else {
    appts = db.appointments;
  }

  // Enrich with doctor info
  const enriched = appts.map(a => ({
    ...a,
    doctor: db.doctors.find(d => d.id === a.doctorId),
    patient: (() => { const u = db.users.find(u => u.id === a.patientId); return u ? { id: u.id, name: u.name } : null; })(),
  }));

  res.json({ appointments: enriched });
});

// POST /api/appointments
app.post('/api/appointments', authenticateToken, requireRole('patient'), (req, res) => {
  const { doctorId, date, time, type, reason } = req.body;

  if (!doctorId || !date || !time || !type) {
    return res.status(400).json({ error: 'doctorId, date, time, and type are required' });
  }

  const doctor = db.doctors.find(d => d.id === doctorId);
  if (!doctor) return res.status(404).json({ error: 'Doctor not found' });

  const appt = {
    id: `A-${Math.floor(1000 + Math.random() * 9000)}`,
    patientId: req.user.id,
    doctorId,
    date,
    time,
    type,
    reason: reason || '',
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  db.appointments.push(appt);

  // Add notification
  db.notifications.push({
    id: uuidv4(),
    userId: req.user.id,
    message: `Appointment #${appt.id} booked with ${doctor.name}`,
    time: 'Just now',
    read: false,
  });

  res.status(201).json({ success: true, appointment: { ...appt, doctor } });
});

// PATCH /api/appointments/:id/status  (staff/admin only)
app.patch('/api/appointments/:id/status', authenticateToken, requireRole('staff', 'admin'), (req, res) => {
  const { status } = req.body;
  const validStatuses = ['pending', 'confirmed', 'cancelled', 'completed'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${validStatuses.join(', ')}` });
  }

  const appt = db.appointments.find(a => a.id === req.params.id);
  if (!appt) return res.status(404).json({ error: 'Appointment not found' });

  appt.status = status;

  // Notify patient
  db.notifications.push({
    id: uuidv4(),
    userId: appt.patientId,
    message: `Appointment #${appt.id} has been ${status}`,
    time: 'Just now',
    read: false,
  });

  res.json({ success: true, appointment: appt });
});

// DELETE /api/appointments/:id
app.delete('/api/appointments/:id', authenticateToken, (req, res) => {
  const idx = db.appointments.findIndex(a => {
    if (req.user.role === 'patient') return a.id === req.params.id && a.patientId === req.user.id;
    return a.id === req.params.id;
  });
  if (idx === -1) return res.status(404).json({ error: 'Appointment not found' });

  db.appointments.splice(idx, 1);
  res.json({ success: true });
});

// ─── Prescriptions ──────────────────────────────────────────────────────────────

// GET /api/prescriptions
app.get('/api/prescriptions', authenticateToken, (req, res) => {
  let rxs;
  if (req.user.role === 'patient') {
    rxs = db.prescriptions.filter(r => r.patientId === req.user.id);
  } else {
    rxs = db.prescriptions;
  }

  const enriched = rxs.map(r => ({
    ...r,
    doctor: db.doctors.find(d => d.id === r.doctorId),
  }));

  res.json({ prescriptions: enriched });
});

// POST /api/prescriptions  (staff/admin only)
app.post('/api/prescriptions', authenticateToken, requireRole('staff', 'admin'), (req, res) => {
  const { patientId, medication, dosage, frequency, duration, notes } = req.body;
  if (!patientId || !medication || !dosage) {
    return res.status(400).json({ error: 'patientId, medication, and dosage are required' });
  }

  const rx = {
    id: uuidv4(),
    patientId,
    doctorId: req.user.id,
    medication,
    dosage,
    frequency: frequency || '',
    duration: duration || '',
    notes: notes || '',
    issuedAt: new Date().toISOString().split('T')[0],
    renewalDue: null,
  };

  db.prescriptions.push(rx);
  res.status(201).json({ success: true, prescription: rx });
});

// ─── Emergency SOS ──────────────────────────────────────────────────────────────

// POST /api/emergency/sos
app.post('/api/emergency/sos', authenticateToken, (req, res) => {
  const { location, ward } = req.body;

  const emergency = {
    id: uuidv4(),
    userId: req.user.id,
    userName: req.user.name,
    location: location || 'Unknown',
    ward: ward || 'Unknown',
    status: 'active',
    triggeredAt: new Date().toISOString(),
    eta: '~3 mins',
    nearbyHospitals: [
      { name: 'Apollo Hospital', distance: '0.8 km' },
      { name: 'City Medical Centre', distance: '1.2 km' },
      { name: 'Government General Hospital', distance: '2.1 km' },
    ],
  };

  db.emergencies.push(emergency);

  // Notify all staff
  db.users
    .filter(u => u.role === 'staff' || u.role === 'admin')
    .forEach(u => {
      db.notifications.push({
        id: uuidv4(),
        userId: u.id,
        message: `🚨 Emergency SOS from ${req.user.name} at ${emergency.ward}`,
        time: 'Just now',
        read: false,
      });
    });

  res.status(201).json({ success: true, emergency });
});

// POST /api/emergency/:id/cancel
app.post('/api/emergency/:id/cancel', authenticateToken, (req, res) => {
  const em = db.emergencies.find(e => e.id === req.params.id);
  if (!em) return res.status(404).json({ error: 'Emergency not found' });
  em.status = 'cancelled';
  res.json({ success: true, emergency: em });
});

// GET /api/emergency/active  (staff/admin)
app.get('/api/emergency/active', authenticateToken, requireRole('staff', 'admin'), (req, res) => {
  res.json({ emergencies: db.emergencies.filter(e => e.status === 'active') });
});

// ─── HealthBot Chat ─────────────────────────────────────────────────────────────

const BOT_RESPONSES = {
  appointment: {
    keywords: ['appointment', 'book', 'schedule', 'doctor', 'visit'],
    reply: "I can help you book an appointment! Use the **Book Appointment** panel on the right, or tell me your preferred doctor and I'll guide you through it.",
  },
  medication: {
    keywords: ['medication', 'medicine', 'prescription', 'drug', 'metformin', 'aspirin', 'pill', 'dose'],
    reply: "Your current medications are listed under **My Prescriptions**. You have Metformin (500mg, twice daily) and Aspirin (75mg, once daily). Would you like a renewal reminder?",
  },
  symptom: {
    keywords: ['pain', 'fever', 'headache', 'cold', 'cough', 'tired', 'dizzy', 'symptom', 'hurt', 'ill', 'sick', 'nausea'],
    reply: "I'm sorry to hear you're not feeling well. Please describe your symptoms in detail and I'll recommend the right specialist. For emergencies, use the **🚨 SOS** button immediately.",
  },
  emergency: {
    keywords: ['emergency', 'sos', 'urgent', 'help', 'critical', 'ambulance'],
    reply: "⚠️ If this is a medical emergency, press the **Emergency SOS** button immediately! It will alert all nearby staff and call an ambulance.",
  },
  greeting: {
    keywords: ['hi', 'hello', 'hey', 'good morning', 'good evening', 'howdy'],
    reply: "Hello! 👋 I'm HealthBot, your AI healthcare assistant. I can help with appointments, medications, symptoms, and more. How can I assist you today?",
  },
  default: {
    reply: "I'm here to help! You can ask me about:\n- 📅 **Booking appointments**\n- 💊 **Your medications**\n- 🩺 **Symptom guidance**\n- 🚨 **Emergency help**",
  },
};

function getBotReply(message) {
  const lower = message.toLowerCase();
  for (const [, cfg] of Object.entries(BOT_RESPONSES)) {
    if (cfg.keywords && cfg.keywords.some(k => lower.includes(k))) {
      return cfg.reply;
    }
  }
  return BOT_RESPONSES.default.reply;
}

// POST /api/chat
app.post('/api/chat', authenticateToken, (req, res) => {
  const { message } = req.body;
  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'Message is required' });
  }

  const userId = req.user.id;
  if (!db.chatHistory[userId]) db.chatHistory[userId] = [];

  const userMsg = { role: 'user', content: message, timestamp: new Date().toISOString() };
  const botMsg  = { role: 'bot',  content: getBotReply(message), timestamp: new Date().toISOString() };

  db.chatHistory[userId].push(userMsg, botMsg);

  res.json({ reply: botMsg.content, timestamp: botMsg.timestamp });
});

// GET /api/chat/history
app.get('/api/chat/history', authenticateToken, (req, res) => {
  res.json({ history: db.chatHistory[req.user.id] || [] });
});

// ─── Dashboard Stats (admin/staff) ─────────────────────────────────────────────

// GET /api/dashboard/stats
app.get('/api/dashboard/stats', authenticateToken, requireRole('staff', 'admin'), (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  res.json({
    totalPatients: db.users.filter(u => u.role === 'patient').length,
    totalDoctors: db.doctors.length,
    appointmentsToday: db.appointments.filter(a => a.date === today).length,
    activeEmergencies: db.emergencies.filter(e => e.status === 'active').length,
    pendingAppointments: db.appointments.filter(a => a.status === 'pending').length,
    totalAppointments: db.appointments.length,
  });
});

// ─── Health Check ───────────────────────────────────────────────────────────────

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'HealthCore API', timestamp: new Date().toISOString() });
});

// ─── 404 Handler ────────────────────────────────────────────────────────────────

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

// ─── Start ──────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`\n✅ HealthCore API running at http://localhost:${PORT}`);
  console.log(`\n📋 Demo Credentials:`);
  console.log(`   Patient  → patient@demo.com / patient123`);
  console.log(`   Staff    → staff@demo.com   / staff123`);
  console.log(`   Admin    → admin@demo.com   / admin123`);
  console.log(`\n📖 API Docs: http://localhost:${PORT}/api/health\n`);
});

module.exports = app;
