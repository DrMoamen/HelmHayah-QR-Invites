const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const path = require('path');
const QRCode = require('qrcode');
const bodyParser = require('body-parser');
const { v4: uuidv4 } = require('uuid');
const User = require('./models/User');
const Event = require('./models/Event');
const Invite = require('./models/Invite');

require('dotenv').config();

const app = express();

// Config
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/qr-invite';
const SESSION_SECRET = process.env.SESSION_SECRET || 'change_this_secret';

mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(()=>console.log('MongoDB connected'))
  .catch(err=>console.error(err));

app.set('view engine','ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());

app.use(session({
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: MONGO_URI })
}));

// simple auth middleware
function ensureAuth(req,res,next){
  if(req.session && req.session.userId) return next();
  res.redirect('/login');
}

// Routes
app.get('/', (req,res)=>{
  if(req.session && req.session.userId) return res.redirect('/dashboard');
  res.render('index', { user: req.session.userId ? req.session.user : null });
});

// Auth: register
app.get('/register', (req,res)=>res.render('register'));
app.post('/register', async (req,res)=>{
  const { name, email, password } = req.body;
  if(!email || !password) return res.render('register',{error:'الرجاء إدخال بريد وكلمة سر'});
  const existing = await User.findOne({ email });
  if(existing) return res.render('register',{error:'البريد مسجل بالفعل'});
  const hash = await bcrypt.hash(password, 10);
  const user = new User({ name, email, password: hash });
  await user.save();
  req.session.userId = user._id;
  req.session.user = { name: user.name, email: user.email };
  res.redirect('/dashboard');
});

// Auth: login
app.get('/login', (req,res)=>res.render('login'));
app.post('/login', async (req,res)=>{
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if(!user) return res.render('login',{error:'بيانات غير صحيحة'});
  const ok = await bcrypt.compare(password, user.password);
  if(!ok) return res.render('login',{error:'بيانات غير صحيحة'});
  req.session.userId = user._id;
  req.session.user = { name: user.name, email: user.email };
  res.redirect('/dashboard');
});

app.get('/logout', (req,res)=>{
  req.session.destroy(()=>res.redirect('/'));
});

// Dashboard
app.get('/dashboard', ensureAuth, async (req,res)=>{
  const events = await Event.find({ owner: req.session.userId }).sort({ createdAt:-1 });
  res.render('dashboard',{ user: req.session.user, events });
});

// Create event
app.post('/events', ensureAuth, async (req,res)=>{
  const { title, description, maxAttendees } = req.body;
  const ev = new Event({ title, description, maxAttendees: maxAttendees || 0, owner: req.session.userId });
  await ev.save();
  res.redirect('/dashboard');
});

// Event details + invites
app.get('/events/:id', ensureAuth, async (req,res)=>{
  const ev = await Event.findById(req.params.id);
  if(!ev) return res.redirect('/dashboard');
  const invites = await Invite.find({ event: ev._id }).sort({ createdAt:-1 });
  res.render('event',{ event: ev, invites });
});

// Create invite and generate QR
app.post('/events/:id/invites', ensureAuth, async (req,res)=>{
  const ev = await Event.findById(req.params.id);
  if(!ev) return res.redirect('/dashboard');
  const { name, email } = req.body;
  const id = uuidv4();
  const invite = new Invite({ _id: id, event: ev._id, name, email, status: 'pending' });
  await invite.save();
  // generate URL (use deployed domain in production)
  const inviteUrl = `${req.protocol}://${req.get('host')}/check/${id}`;
  const qrDataUrl = await QRCode.toDataURL(inviteUrl);
  res.render('invite-created',{ inviteUrl, qrDataUrl, event: ev });
});

// Check/scan page (public)
app.get('/check/:inviteId', async (req,res)=>{
  const invite = await Invite.findById(req.params.inviteId).populate('event');
  if(!invite) return res.status(404).send('دعوة غير موجودة');
  res.render('check',{ invite });
});

// Confirm checkin (public post)
app.post('/check/:inviteId/confirm', async (req,res)=>{
  const invite = await Invite.findById(req.params.inviteId);
  if(!invite) return res.status(404).send('دعوة غير موجودة');
  invite.status = 'checked_in';
  await invite.save();
  res.render('checked',{ invite });
});

// API: basic stats
app.get('/api/events/:id/stats', ensureAuth, async (req,res)=>{
  const total = await Invite.countDocuments({ event: req.params.id });
  const checked = await Invite.countDocuments({ event: req.params.id, status: 'checked_in' });
  const pending = total - checked;
  res.json({ total, checked, pending });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=>console.log(`Server running on ${PORT}`));