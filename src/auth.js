// =====================================
// SIGN IN / ACCOUNT HANDLING (Netlify Identity)
// =====================================

import {
    AUTH_EVENTS,
    acceptInvite,
    AuthError,
    MissingIdentityError,
    getSettings,
    getUser,
    handleAuthCallback,
    login,
    logout,
    onAuthChange,
    requestPasswordRecovery,
    signup,
    updateUser
} from "@netlify/identity";

const body = document.body;
const message = document.getElementById("authMessage");
const views = document.querySelectorAll("[data-auth-view]");

// While a user is resetting their password they are technically
// signed in, but must choose a new password before seeing the app.
let mustResetPassword = false;

// ---------- UI HELPERS ----------

function showView(name) {
    views.forEach(view => {
        view.hidden = view.dataset.authView !== name;
    });
    clearMessage();

    const firstInput = document.querySelector(
        `[data-auth-view="${name}"] input`
    );
    if (firstInput) firstInput.focus();
}

function showMessage(text, type = "error") {
    message.textContent = text;
    message.className = `auth-message ${type}`;
    message.hidden = false;
}

function clearMessage() {
    message.hidden = true;
    message.textContent = "";
}

function setBusy(form, busy) {
    const button = form.querySelector("button[type='submit']");
    if (!button) return;

    if (busy) {
        button.dataset.label = button.textContent;
        button.textContent = "Please wait…";
    } else if (button.dataset.label) {
        button.textContent = button.dataset.label;
    }
    button.disabled = busy;
}

function displayName(user) {
    return user.name || user.userMetadata?.full_name || user.email || "Teacher";
}

function unlock(user) {
    body.classList.remove("locked", "auth-loading");

    const name = displayName(user);
    document.getElementById("userName").textContent = name;
    document.getElementById("userEmail").textContent = user.email || "";
    document.getElementById("userAvatar").textContent =
        name.trim().charAt(0).toUpperCase() || "?";
    document.getElementById("welcomeName").textContent = name;
}

function lock(view = "signin") {
    body.classList.add("locked");
    body.classList.remove("auth-loading");
    showView(view);
}

function friendlyError(error, context) {
    if (error instanceof MissingIdentityError) {
        return "Sign in isn't available right now. Please try again later.";
    }

    if (error instanceof AuthError) {
        const text = (error.message || "").toLowerCase();

        if (text.includes("email not confirmed")) {
            return "Please confirm your email first — check your inbox for the confirmation link.";
        }

        switch (error.status) {
            case 400:
            case 401:
                return context === "signin"
                    ? "Invalid email or password."
                    : error.message;
            case 403:
                return "New sign-ups are closed. Ask the administrator for an invite.";
            case 422:
                return context === "signup"
                    ? "Please use a valid email and a password of at least 6 characters."
                    : "Please check your details and try again.";
            case 429:
                return "Too many attempts. Please check your inbox or try again in a few minutes.";
        }
        return error.message || "Something went wrong. Please try again.";
    }

    return "Something went wrong. Please try again.";
}

// ---------- VIEW SWITCHING LINKS ----------

document.querySelectorAll("[data-show-view]").forEach(link => {
    link.addEventListener("click", event => {
        event.preventDefault();
        showView(link.dataset.showView);
    });
});

// ---------- SIGN IN ----------

document.getElementById("signinForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const email = form.email.value.trim();
    const password = form.password.value;

    setBusy(form, true);
    try {
        const user = await login(email, password);
        form.reset();
        unlock(user);
    } catch (error) {
        showMessage(friendlyError(error, "signin"));
    } finally {
        setBusy(form, false);
    }
});

// ---------- CREATE ACCOUNT ----------

document.getElementById("signupForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const name = form.fullName.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;

    if (password !== form.confirmPassword.value) {
        showMessage("Passwords do not match.");
        return;
    }

    setBusy(form, true);
    try {
        const user = await signup(email, password, { full_name: name });
        form.reset();

        if (user.confirmedAt) {
            unlock(user);
        } else {
            showView("signin");
            showMessage(
                "Account created! Check your email for a confirmation link, then sign in.",
                "success"
            );
        }
    } catch (error) {
        showMessage(friendlyError(error, "signup"));
    } finally {
        setBusy(form, false);
    }
});

// ---------- FORGOT PASSWORD ----------

document.getElementById("forgotForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;

    setBusy(form, true);
    try {
        await requestPasswordRecovery(form.email.value.trim());
        form.reset();
        showView("signin");
        showMessage(
            "If an account exists for that email, a password reset link is on its way.",
            "success"
        );
    } catch (error) {
        showMessage(friendlyError(error, "forgot"));
    } finally {
        setBusy(form, false);
    }
});

// ---------- SET NEW PASSWORD (after reset link) ----------

document.getElementById("resetForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const password = form.password.value;

    if (password !== form.confirmPassword.value) {
        showMessage("Passwords do not match.");
        return;
    }

    setBusy(form, true);
    try {
        const user = await updateUser({ password });
        mustResetPassword = false;
        form.reset();
        unlock(user);
    } catch (error) {
        showMessage(friendlyError(error, "reset"));
    } finally {
        setBusy(form, false);
    }
});

// ---------- SIGN OUT ----------

document.getElementById("signOutBtn").addEventListener("click", async () => {
    try {
        await logout();
    } finally {
        lock("signin");
    }
});

// ---------- KEEP TABS IN SYNC ----------

onAuthChange((event, user) => {
    if (event === AUTH_EVENTS.LOGOUT) {
        lock("signin");
    } else if (event === AUTH_EVENTS.LOGIN && user && !mustResetPassword) {
        unlock(user);
    }
});

// ---------- STARTUP ----------

async function init() {
    // Hide "Create account" if the site is invite-only
    try {
        const settings = await getSettings();
        if (settings.disableSignup) {
            document.querySelectorAll("[data-signup-only]")
                .forEach(element => { element.hidden = true; });
        }
    } catch {
        // Settings are optional; keep the default UI
    }

    // Process links from emails (confirmation, password reset, invites)
    try {
        const result = await handleAuthCallback();

        if (result?.type === "recovery") {
            mustResetPassword = true;
            lock("reset");
            return;
        }

        if (result?.type === "invite") {
            lock("invite");
            document.getElementById("inviteForm").dataset.token = result.token;
            return;
        }

        if (result?.user) {
            unlock(result.user);
            return;
        }
    } catch (error) {
        lock("signin");
        showMessage(friendlyError(error, "callback"));
        return;
    }

    const user = await getUser();
    if (user) {
        unlock(user);
    } else {
        lock("signin");
    }
}

// ---------- ACCEPT INVITE ----------

document.getElementById("inviteForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const password = form.password.value;

    if (password !== form.confirmPassword.value) {
        showMessage("Passwords do not match.");
        return;
    }

    setBusy(form, true);
    try {
        const user = await acceptInvite(form.dataset.token, password);
        form.reset();
        unlock(user);
    } catch (error) {
        showMessage(friendlyError(error, "invite"));
    } finally {
        setBusy(form, false);
    }
});

init();
