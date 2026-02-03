const express = require("express");
const fs = require("fs");
const path = require("path");
const { nanoid } = require("nanoid");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_PATH = path.join(__dirname, "data.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const defaultData = {
  users: [],
  lessons: [],
  bookings: []
};

const readData = () => {
  try {
    const raw = fs.readFileSync(DATA_PATH, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    return { ...defaultData };
  }
};

const writeData = (data) => {
  fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2));
};

const normalizeEmail = (email) => email.trim().toLowerCase();

app.get("/api/lessons", (req, res) => {
  const data = readData();
  res.json(data.lessons);
});

app.post("/api/lessons", (req, res) => {
  const { title, datetime, capacity } = req.body;
  if (!title || !datetime || !capacity) {
    return res.status(400).json({ error: "Titolo, data e capienza sono obbligatori." });
  }

  const data = readData();
  const lesson = {
    id: nanoid(),
    title: title.trim(),
    datetime,
    capacity: Number(capacity),
    canceled: false,
    attendees: []
  };

  data.lessons.push(lesson);
  writeData(data);

  return res.status(201).json(lesson);
});

app.post("/api/lessons/:id/cancel", (req, res) => {
  const data = readData();
  const lesson = data.lessons.find((item) => item.id === req.params.id);
  if (!lesson) {
    return res.status(404).json({ error: "Lezione non trovata." });
  }

  if (lesson.canceled) {
    return res.status(200).json(lesson);
  }

  lesson.canceled = true;
  data.bookings
    .filter((booking) => booking.lessonId === lesson.id && booking.status === "active")
    .forEach((booking) => {
      booking.status = "canceled_by_admin";
      booking.updatedAt = new Date().toISOString();
    });
  lesson.attendees = [];

  writeData(data);
  return res.json(lesson);
});

app.get("/api/lessons/:id/attendees", (req, res) => {
  const data = readData();
  const lesson = data.lessons.find((item) => item.id === req.params.id);
  if (!lesson) {
    return res.status(404).json({ error: "Lezione non trovata." });
  }

  const attendees = data.users.filter((user) => lesson.attendees.includes(user.id));
  return res.json(attendees);
});

app.post("/api/users", (req, res) => {
  const { name, email } = req.body;
  if (!name || !email) {
    return res.status(400).json({ error: "Nome ed email sono obbligatori." });
  }

  const data = readData();
  const normalizedEmail = normalizeEmail(email);
  let user = data.users.find((item) => item.email === normalizedEmail);

  if (!user) {
    user = {
      id: nanoid(),
      name: name.trim(),
      email: normalizedEmail,
      createdAt: new Date().toISOString()
    };
    data.users.push(user);
    writeData(data);
  }

  return res.status(201).json(user);
});

app.get("/api/users", (req, res) => {
  const data = readData();
  if (!req.query.email) {
    return res.json(data.users);
  }

  const normalizedEmail = normalizeEmail(String(req.query.email));
  const user = data.users.find((item) => item.email === normalizedEmail);
  if (!user) {
    return res.status(404).json({ error: "Utente non trovato." });
  }

  return res.json(user);
});

app.get("/api/users/:id/bookings", (req, res) => {
  const data = readData();
  const user = data.users.find((item) => item.id === req.params.id);
  if (!user) {
    return res.status(404).json({ error: "Utente non trovato." });
  }

  const bookings = data.bookings
    .filter((booking) => booking.userId === user.id)
    .map((booking) => {
      const lesson = data.lessons.find((item) => item.id === booking.lessonId);
      return {
        ...booking,
        lesson
      };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return res.json(bookings);
});

app.post("/api/bookings", (req, res) => {
  const { userId, lessonId } = req.body;
  const data = readData();

  const user = data.users.find((item) => item.id === userId);
  const lesson = data.lessons.find((item) => item.id === lessonId);

  if (!user || !lesson) {
    return res.status(404).json({ error: "Utente o lezione non trovati." });
  }

  if (lesson.canceled) {
    return res.status(400).json({ error: "La lezione è stata annullata." });
  }

  const existing = data.bookings.find(
    (booking) => booking.userId === userId && booking.lessonId === lessonId && booking.status === "active"
  );
  if (existing) {
    return res.status(400).json({ error: "Sei già iscritto a questa lezione." });
  }

  if (lesson.attendees.length >= lesson.capacity) {
    return res.status(400).json({ error: "Lezione al completo." });
  }

  const booking = {
    id: nanoid(),
    userId,
    lessonId,
    status: "active",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  data.bookings.push(booking);
  lesson.attendees.push(userId);

  writeData(data);
  return res.status(201).json(booking);
});

app.post("/api/bookings/:id/cancel", (req, res) => {
  const { userId } = req.body;
  const data = readData();

  const booking = data.bookings.find((item) => item.id === req.params.id);
  if (!booking) {
    return res.status(404).json({ error: "Prenotazione non trovata." });
  }

  if (booking.userId !== userId) {
    return res.status(403).json({ error: "Operazione non consentita." });
  }

  if (booking.status !== "active") {
    return res.status(200).json(booking);
  }

  booking.status = "canceled_by_user";
  booking.updatedAt = new Date().toISOString();

  const lesson = data.lessons.find((item) => item.id === booking.lessonId);
  if (lesson) {
    lesson.attendees = lesson.attendees.filter((id) => id !== booking.userId);
  }

  writeData(data);
  return res.json(booking);
});

app.listen(PORT, () => {
  console.log(`Server avviato su http://localhost:${PORT}`);
});
