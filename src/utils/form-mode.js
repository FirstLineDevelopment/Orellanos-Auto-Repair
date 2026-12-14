function setStatus(status, message, state = "") {
  if (!status) return;
  status.textContent = message;
  status.dataset.state = state;
}

function responseAcknowledged(response, payload) {
  if (!response.ok) return false;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
  const accepted = payload.ok === true || payload.accepted === true || payload.status === "accepted";
  return accepted && typeof payload.receiptId === "string" && payload.receiptId.trim().length > 0;
}

const DEFAULT_REQUEST_TIMEOUT_MS = 15000;
const MAX_REQUEST_TIMEOUT_MS = 120000;

function boundedTimeout(value) {
  const timeout = Number(value);
  if (!Number.isFinite(timeout) || timeout <= 0 || timeout > MAX_REQUEST_TIMEOUT_MS) {
    return DEFAULT_REQUEST_TIMEOUT_MS;
  }
  return Math.floor(timeout);
}

export function bindFormModes({
  formSelector = "[data-firstline-form]",
  defaultMode = "request",
  requestForm = {},
  statusSelector = ".fl-status"
} = {}) {
  document.querySelectorAll(formSelector).forEach((form) => {
    const mode = form.dataset.formMode || defaultMode;
    const fields = form.querySelector("[data-form-fields]");
    const submit = form.querySelector('button[type="submit"]');
    const status = form.querySelector(statusSelector);
    const submissionsDisabled = form.dataset.submissionsDisabled === "true";
    const method = (form.dataset.formMethod || requestForm.method || "POST").toUpperCase();
    const fallbackPhone = requestForm.fallbackPhone || "2037065687";
    const defaultButtonLabel = submit?.textContent?.trim() || "Request service";

    form.dataset.formMode = mode;
    if (fields instanceof HTMLFieldSetElement) fields.disabled = submissionsDisabled;
    if (submissionsDisabled && submit instanceof HTMLButtonElement) submit.disabled = true;

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submissionsDisabled) return;
      if (!form.checkValidity()) { form.reportValidity(); return; }
      if (form.dataset.submitting === "true") return;

      const endpoint = form.dataset.formEndpoint || requestForm.endpoint || "";

      if (!endpoint) {
        setStatus(status, "Online requests are not available right now. Please call us directly for service.", "unavailable");
        return;
      }

      form.dataset.submitting = "true";
      if (submit instanceof HTMLButtonElement) {
        submit.disabled = true;
        submit.textContent = "Sending request…";
      }
      setStatus(status, "Sending your request…", "pending");

      const requestTimeoutMs = boundedTimeout(form.dataset.formTimeoutMs || requestForm.timeoutMs);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), requestTimeoutMs);
      try {
        const response = await fetch(endpoint, {
          method,
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify(Object.fromEntries(new FormData(form).entries())),
          signal: controller.signal
        });
        let payload = null;
        try { payload = await response.json(); } catch { /* An unparseable response is not an acknowledgement. */ }

        if (!responseAcknowledged(response, payload)) {
          throw new Error("The request receiver did not acknowledge this submission.");
        }

        form.reset();
        setStatus(status, "Your request was sent successfully. For urgent needs, please call us directly.", "success");
      } catch {
        setStatus(status, "We could not send your request. Please call us directly for service.", "error");
      } finally {
        clearTimeout(timeoutId);
        form.dataset.submitting = "false";
        if (submit instanceof HTMLButtonElement) {
          submit.disabled = false;
          submit.textContent = defaultButtonLabel;
        }
      }
    });

    if (!form.querySelector(".form-call-fallback")) {
      form.insertAdjacentHTML("beforeend", `<p class="form-call-fallback"><a href="tel:${fallbackPhone}">Prefer to call? (203) 706-5687</a></p>`);
    }
  });
}