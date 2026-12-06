
// =====================================
// STUDENT ATTENDANCE MONITORING SYSTEM
// =====================================

// Load saved data
let students = JSON.parse(
    localStorage.getItem("students")
) || [];

let attendanceRecords = JSON.parse(
    localStorage.getItem("attendanceRecords")
) || {};

// HTML ELEMENTS
const studentForm = document.getElementById("studentForm");
const studentTable = document.getElementById("studentTable");
const attendanceTable = document.getElementById("attendanceTable");
const attendanceDate = document.getElementById("attendanceDate");

// TODAY'S DATE
function getLocalDate() {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

const today = getLocalDate();

attendanceDate.value = today;

document.getElementById("todayDate").textContent =
    new Date().toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric"
    });

// SAVE DATA
function saveData() {
    localStorage.setItem("students", JSON.stringify(students));

    localStorage.setItem(
        "attendanceRecords",
        JSON.stringify(attendanceRecords)
    );
}

// GET ATTENDANCE HISTORY
function getHistory(studentId) {
    return Object.values(attendanceRecords)
        .filter(record => record[studentId])
        .map(record => record[studentId]);
}

// CALCULATE ATTENDANCE PERCENTAGE
function getPercentage(studentId) {
    const history = getHistory(studentId);

    if (history.length === 0) return 0;

    const attended = history.filter(
        status => status === "Present" || status === "Late"
    ).length;

    return Math.round((attended / history.length) * 100);
}

// GET ABSENCES
function getAbsences(studentId) {
    return getHistory(studentId).filter(
        status => status === "Absent"
    ).length;
}

// ADD STUDENT
studentForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const id = document.getElementById("studentId")
        .value.trim();

    const name = document.getElementById("studentName")
        .value.trim();

    const section = document.getElementById("studentSection")
        .value.trim();

    // PREVENT DUPLICATE ID
    const duplicateId = students.some(
        student => student.id.toLowerCase() === id.toLowerCase()
    );

    // PREVENT DUPLICATE NAME
    const duplicateName = students.some(
        student => student.name.toLowerCase() === name.toLowerCase()
    );

    if (duplicateId || duplicateName) {
        alert(
            duplicateId
                ? "This Student ID already exists!"
                : "This student is already registered!"
        );
        return;
    }

    const newStudent = {
        id: id,
        name: name,
        section: section
    };

    students.push(newStudent);

    saveData();

    studentForm.reset();

    renderAll();

    alert("Student successfully added!");
});

// DISPLAY STUDENT RECORDS
function renderStudents() {
    studentTable.innerHTML = "";

    const search = document.getElementById("searchStudent")
        .value.toLowerCase();

    const filteredStudents = students.filter(student =>
        student.id.toLowerCase().includes(search) ||
        student.name.toLowerCase().includes(search) ||
        student.section.toLowerCase().includes(search)
    );

    if (filteredStudents.length === 0) {
        studentTable.innerHTML = `
            <tr>
                <td colspan="6" class="empty">
                    No students found.
                </td>
            </tr>
        `;
        return;
    }

    filteredStudents.forEach(student => {
        const percentage = getPercentage(student.id);
        const absences = getAbsences(student.id);

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(student.id)}</td>
            <td>${escapeHTML(student.name)}</td>
            <td>${escapeHTML(student.section)}</td>
            <td>${absences} absence(s)</td>
            <td>
                <strong>${percentage}%</strong>
            </td>
            <td>
                <button class="delete-btn"
                    data-id="${encodeURIComponent(student.id)}">
                    🗑 Delete
                </button>
            </td>
        `;

        studentTable.appendChild(row);
    });
}

// PREVENT HTML INJECTION IN DISPLAYED TEXT
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

// DELETE STUDENT
studentTable.addEventListener("click", function(event) {
    const button = event.target.closest(".delete-btn");

    if (!button) return;

    const id = decodeURIComponent(button.dataset.id);

    if (!confirm("Are you sure you want to delete this student and their records?")) {
        return;
    }

    students = students.filter(student => student.id !== id);

    // Remove the student's attendance history
    Object.keys(attendanceRecords).forEach(date => {
        delete attendanceRecords[date][id];

        if (Object.keys(attendanceRecords[date]).length === 0) {
            delete attendanceRecords[date];
        }
    });

    saveData();
    renderAll();
});

// SEARCH STUDENTS
document.getElementById("searchStudent")
    .addEventListener("input", renderStudents);

// DISPLAY ATTENDANCE FORM
function renderAttendance() {
    attendanceTable.innerHTML = "";

    if (students.length === 0) {
        attendanceTable.innerHTML = `
            <tr>
                <td colspan="4" class="empty">
                    Please register students first.
                </td>
            </tr>
        `;
        return;
    }

    const selectedDate = attendanceDate.value;

    const records = attendanceRecords[selectedDate] || {};

    students.forEach(student => {
        const savedStatus = records[student.id] || "";

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(student.id)}</td>
            <td>${escapeHTML(student.name)}</td>
            <td>${escapeHTML(student.section)}</td>
            <td>
                <select class="attendance-status"
                    data-id="${encodeURIComponent(student.id)}">

                    <option value=""
                        ${savedStatus === "" ? "selected" : ""}>
                        Select Status
                    </option>

                    <option value="Present"
                        ${savedStatus === "Present" ? "selected" : ""}>
                        Present
                    </option>

                    <option value="Absent"
                        ${savedStatus === "Absent" ? "selected" : ""}>
                        Absent
                    </option>

                    <option value="Late"
                        ${savedStatus === "Late" ? "selected" : ""}>
                        Late
                    </option>

                </select>
            </td>
        `;

        attendanceTable.appendChild(row);
    });
}

// SAVE ATTENDANCE
document.getElementById("saveAttendance")
    .addEventListener("click", function() {

        const selectedDate = attendanceDate.value;

        if (!selectedDate) {
            alert("Please select a date.");
            return;
        }

        // Prevent recording future attendance
        if (selectedDate > today) {
            alert("You cannot record attendance for a future date.");
            return;
        }

        if (students.length === 0) {
            alert("Please add students first.");
            return;
        }

        const selects = document.querySelectorAll(
            ".attendance-status"
        );

        const newRecords = {};

        for (const select of selects) {
            const id = decodeURIComponent(select.dataset.id);

            if (!select.value) {
                alert("Please select an attendance status for every student.");
                return;
            }

            newRecords[id] = select.value;
        }

        attendanceRecords[selectedDate] = newRecords;

        saveData();
        renderAll();

        alert("Attendance successfully saved!");
    });

// CHANGE DATE
attendanceDate.addEventListener("change", renderAttendance);

// DASHBOARD
function renderDashboard() {

    const total = students.length;

    const records = attendanceRecords[today] || {};

    const statuses = Object.values(records);

    const present = statuses.filter(
        status => status === "Present"
    ).length;

    const absent = statuses.filter(
        status => status === "Absent"
    ).length;

    const late = statuses.filter(
        status => status === "Late"
    ).length;

    const attendanceRate = total > 0
        ? Math.round(((present + late) / total) * 100)
        : 0;

    document.getElementById("totalStudents").textContent = total;
    document.getElementById("presentCount").textContent = present;
    document.getElementById("absentCount").textContent = absent;
    document.getElementById("lateCount").textContent = late;

    document.getElementById("attendanceRate").textContent =
        attendanceRate + "%";

    document.getElementById("progressCircle").style.background =
        `conic-gradient(#8064D8 ${attendanceRate * 3.6}deg, #ECE8F6 0deg)`;
}

// NOTIFICATIONS
function renderNotifications() {

    const notificationList =
        document.getElementById("notificationList");

    notificationList.innerHTML = "";

    // Show alerts at 3 or more absences
    // OR when attendance is below 75% after at least 1 record.

    const studentsAtRisk = students.filter(student => {
        const absences = getAbsences(student.id);
        const history = getHistory(student.id);
        const percentage = getPercentage(student.id);

        return absences >= 3 ||
            (history.length > 0 && percentage < 75);
    });

    if (studentsAtRisk.length === 0) {
        notificationList.innerHTML = `
            <div class="success-message">
                🎉 Great job! No students currently meet
                the attendance warning criteria.
            </div>
        `;
        return;
    }

    studentsAtRisk.forEach(student => {

        const absences = getAbsences(student.id);
        const percentage = getPercentage(student.id);

        const notice = document.createElement("div");

        notice.className = "warning";

        notice.innerHTML = `
            <strong>⚠️ Attendance Warning</strong>
            <p>
                ${escapeHTML(student.name)}
                (${escapeHTML(student.id)}) has
                ${absences} absences.
            </p>
            <p>Attendance Rate: ${percentage}%</p>
            <small>
                Please monitor this student's attendance.
            </small>
        `;

        notificationList.appendChild(notice);
    });
}

// REFRESH ALL SECTIONS
function renderAll() {
    renderStudents();
    renderAttendance();
    renderDashboard();
    renderNotifications();
}

// INITIALIZE SYSTEM
renderAll();
