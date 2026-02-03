const lessonForm = document.getElementById("lesson-form");
const lessonContainer = document.getElementById("lessons");
const attendeesContainer = document.getElementById("attendees");

const formatDateTime = (value) => new Date(value).toLocaleString("it-IT");

const fetchJson = async (url, options = {}) => {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Errore imprevisto");
  }
  return data;
};

const renderLessons = (lessons) => {
  lessonContainer.innerHTML = "";
  if (!lessons.length) {
    lessonContainer.innerHTML = "<p class=\"muted\">Nessuna lezione pianificata.</p>";
    return;
  }

  lessons.forEach((lesson) => {
    const card = document.createElement("div");
    card.className = "card";

    const status = lesson.canceled ? "Annullata" : "Attiva";
    const badgeClass = lesson.canceled ? "danger" : "success";

    card.innerHTML = `
      <h3>${lesson.title}</h3>
      <p class="muted">${formatDateTime(lesson.datetime)}</p>
      <p class="muted">Capienza: ${lesson.capacity} • Iscritti: ${lesson.attendees.length}</p>
      <span class="badge ${badgeClass}">${status}</span>
      <div class="inline-actions" style="margin-top: 12px;">
        <button class="ghost" data-action="attendees" data-id="${lesson.id}">Vedi iscritti</button>
        <button class="secondary" data-action="cancel" data-id="${lesson.id}" ${lesson.canceled ? "disabled" : ""}>
          Annulla lezione
        </button>
      </div>
    `;
    lessonContainer.appendChild(card);
  });
};

const renderAttendees = (lesson, attendees) => {
  attendeesContainer.innerHTML = "";
  if (!lesson) {
    attendeesContainer.innerHTML = "<p class=\"muted\">Seleziona una lezione per vedere gli iscritti.</p>";
    return;
  }

  attendeesContainer.innerHTML = `
    <div class="card">
      <h3>${lesson.title}</h3>
      <p class="muted">${formatDateTime(lesson.datetime)}</p>
      <p class="muted">Iscritti: ${attendees.length}</p>
    </div>
  `;

  if (!attendees.length) {
    attendeesContainer.innerHTML += "<p class=\"muted\">Nessun iscritto per questa lezione.</p>";
    return;
  }

  attendees.forEach((attendee) => {
    const row = document.createElement("div");
    row.className = "card";
    row.innerHTML = `
      <strong>${attendee.name}</strong>
      <p class="muted">${attendee.email}</p>
    `;
    attendeesContainer.appendChild(row);
  });
};

const loadLessons = async () => {
  try {
    const lessons = await fetchJson("/api/lessons");
    renderLessons(lessons);
    renderAttendees(null, []);
  } catch (error) {
    lessonContainer.innerHTML = `<p class="muted">${error.message}</p>`;
  }
};

lessonForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(lessonForm);
  const payload = Object.fromEntries(formData.entries());

  try {
    await fetchJson("/api/lessons", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    lessonForm.reset();
    await loadLessons();
  } catch (error) {
    alert(error.message);
  }
});

lessonContainer.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  const lessonId = button.dataset.id;
  const action = button.dataset.action;
  if (!lessonId || !action) return;

  try {
    if (action === "cancel") {
      await fetchJson(`/api/lessons/${lessonId}/cancel`, { method: "POST" });
      await loadLessons();
      renderAttendees(null, []);
    }

    if (action === "attendees") {
      const [lessons, attendees] = await Promise.all([
        fetchJson("/api/lessons"),
        fetchJson(`/api/lessons/${lessonId}/attendees`)
      ]);
      const lesson = lessons.find((item) => item.id === lessonId);
      renderAttendees(lesson, attendees);
    }
  } catch (error) {
    alert(error.message);
  }
});

loadLessons();
