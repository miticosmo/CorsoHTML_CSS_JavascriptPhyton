const userForm = document.getElementById("user-form");
const userInfo = document.getElementById("user-info");
const lessonList = document.getElementById("lesson-list");
const bookingHistory = document.getElementById("booking-history");

let currentUser = null;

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

const showUser = (user) => {
  currentUser = user;
  userInfo.hidden = false;
  userInfo.textContent = `Bentornato ${user.name}! Ora puoi prenotare le lezioni.`;
};

const renderLessons = (lessons, bookings = []) => {
  lessonList.innerHTML = "";
  if (!lessons.length) {
    lessonList.innerHTML = "<p class=\"muted\">Nessuna lezione disponibile.</p>";
    return;
  }

  lessons.forEach((lesson) => {
    const card = document.createElement("div");
    card.className = "card";

    const booking = bookings.find(
      (item) => item.lessonId === lesson.id && item.status === "active"
    );

    const statusBadge = lesson.canceled
      ? "<span class=\"badge danger\">Annullata</span>"
      : "<span class=\"badge success\">Attiva</span>";

    const availability = lesson.attendees.length >= lesson.capacity
      ? "<span class=\"badge warning\">Completa</span>"
      : "<span class=\"badge success\">Disponibile</span>";

    card.innerHTML = `
      <h3>${lesson.title}</h3>
      <p class="muted">${formatDateTime(lesson.datetime)}</p>
      <p class="muted">Capienza: ${lesson.capacity} • Iscritti: ${lesson.attendees.length}</p>
      <div class="inline-actions" style="margin-top: 8px;">
        ${statusBadge}
        ${availability}
      </div>
      <div class="inline-actions" style="margin-top: 12px;">
        <button data-action="book" data-id="${lesson.id}" ${!currentUser || lesson.canceled ? "disabled" : ""}>
          Prenota
        </button>
        <button class="ghost" data-action="cancel" data-id="${booking?.id || ""}" ${!booking ? "disabled" : ""}>
          Disdici
        </button>
      </div>
    `;
    lessonList.appendChild(card);
  });
};

const renderHistory = (bookings) => {
  bookingHistory.innerHTML = "";
  if (!bookings.length) {
    bookingHistory.innerHTML = "<p class=\"muted\">Nessuna prenotazione registrata.</p>";
    return;
  }

  bookings.forEach((booking) => {
    const lessonTitle = booking.lesson ? booking.lesson.title : "Lezione rimossa";
    const lessonDate = booking.lesson ? formatDateTime(booking.lesson.datetime) : "";

    let badgeClass = "success";
    let badgeLabel = "Attiva";
    if (booking.status === "canceled_by_user") {
      badgeClass = "warning";
      badgeLabel = "Disdetta dall'utente";
    }
    if (booking.status === "canceled_by_admin") {
      badgeClass = "danger";
      badgeLabel = "Annullata dall'admin";
    }

    const row = document.createElement("div");
    row.className = "card";
    row.innerHTML = `
      <h3>${lessonTitle}</h3>
      <p class="muted">${lessonDate}</p>
      <span class="badge ${badgeClass}">${badgeLabel}</span>
      <p class="muted">Prenotata il ${formatDateTime(booking.createdAt)}</p>
    `;
    bookingHistory.appendChild(row);
  });
};

const loadData = async () => {
  const [lessons, bookings] = await Promise.all([
    fetchJson("/api/lessons"),
    currentUser ? fetchJson(`/api/users/${currentUser.id}/bookings`) : Promise.resolve([])
  ]);

  renderLessons(lessons, bookings);
  renderHistory(bookings);
};

userForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(userForm);
  const payload = Object.fromEntries(formData.entries());

  try {
    const user = await fetchJson("/api/users", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    showUser(user);
    await loadData();
  } catch (error) {
    alert(error.message);
  }
});

lessonList.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button || !currentUser) return;

  const action = button.dataset.action;
  try {
    if (action === "book") {
      await fetchJson("/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          userId: currentUser.id,
          lessonId: button.dataset.id
        })
      });
    }

    if (action === "cancel") {
      await fetchJson(`/api/bookings/${button.dataset.id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ userId: currentUser.id })
      });
    }

    await loadData();
  } catch (error) {
    alert(error.message);
  }
});

loadData();
