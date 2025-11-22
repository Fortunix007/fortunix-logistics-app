// ===============================
// Fortunix Booking Front-End Script
// Hosted at: /website
// ===============================

// API endpoint on the SAME app
const API_ENDPOINT = "/api/public/bookings";

// Contact details for notifications
// TODO: replace with your actual details
const OPS_EMAIL = "ops@fortunix.com";
const WHATSAPP_NUMBER = "2348000000000"; // e.g. 234813xxxxxxx (no leading 0)

document.addEventListener("DOMContentLoaded", () => {
  const yearSpan = document.getElementById("year");
  if (yearSpan) {
    yearSpan.textContent = new Date().getFullYear();
  }

  const bookingForm = document.getElementById("bookingForm");
  const bookingAlert = document.getElementById("bookingAlert");
  let submitBtn = document.getElementById("submitBtn");

  if (!bookingForm) {
    console.warn("[Fortunix Website] bookingForm not found.");
    return;
  }

  // Fallback: grab the submit button inside the form if no #submitBtn id
  if (!submitBtn) {
    submitBtn = bookingForm.querySelector('button[type="submit"]');
  }

  console.log("[Fortunix Website] Script loaded. API:", API_ENDPOINT);

  function setAlert(type, message) {
    if (!bookingAlert) return;
    bookingAlert.classList.remove(
      "d-none",
      "alert-success",
      "alert-danger",
      "alert-info",
    );
    if (type === "success") {
      bookingAlert.classList.add("alert-success");
    } else if (type === "error") {
      bookingAlert.classList.add("alert-danger");
    } else if (type === "info") {
      bookingAlert.classList.add("alert-info");
    }
    bookingAlert.innerHTML = message;
    bookingAlert.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function mapPaymentMethod(frontValue) {
    switch (frontValue) {
      case "Cash":
      case "Cash on Delivery":
        return "cash";
      case "Bank Transfer":
      case "Transfer":
        return "transfer";
      case "POS":
        return "pos";
      default:
        return "cash";
    }
  }

  bookingForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    // Match only the fields that actually exist in the HTML
    const requiredIds = [
      "fullName",
      "phone",
      "packageType",
      "pickupAddress",
      "dropoffAddress",
      "deliveryDate",
      "deliveryTime",
      "paymentMethod",
    ];

    let valid = true;

    requiredIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const value = el.value ? el.value.trim() : "";
      if (!value) {
        el.classList.add("is-invalid");
        valid = false;
      } else {
        el.classList.remove("is-invalid");
      }
    });

    if (!valid) {
      setAlert("error", "<strong>Please fill in all required fields.</strong>");
      const firstInvalid = document.querySelector(".is-invalid");
      if (firstInvalid) {
        firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
        firstInvalid.focus();
      }
      return;
    }

    const getVal = (id) => {
      const el = document.getElementById(id);
      return el && el.value ? el.value.trim() : "";
    };

    const fullName = getVal("fullName");

    // customerType is optional (not in your current HTML) – default to "Personal"
    const customerTypeEl = document.getElementById("customerType");
    const customerType =
      customerTypeEl && customerTypeEl.value.trim()
        ? customerTypeEl.value.trim()
        : "Personal";

    const phone = getVal("phone");
    const emailEl = document.getElementById("email");
    const email = emailEl && emailEl.value ? emailEl.value.trim() : "";
    const packageType = getVal("packageType");
    const pickupAddress = getVal("pickupAddress");
    const dropoffAddress = getVal("dropoffAddress");
    const deliveryDate = getVal("deliveryDate");
    const deliveryTime = getVal("deliveryTime");
    const paymentMethodFront = getVal("paymentMethod");
    const notesEl = document.getElementById("notes");
    const notes = notesEl && notesEl.value ? notesEl.value.trim() : "";

    const packageDescriptionParts = [
      `Customer type: ${customerType}`,
      `Package: ${packageType}`,
      notes ? `Notes: ${notes}` : null,
      `Requested: ${deliveryDate} ${deliveryTime}`,
      email ? `Email: ${email}` : null,
    ].filter(Boolean);

    const payload = {
      customerName: fullName,
      customerPhone: phone,
      pickupAddress,
      dropoffAddress,
      packageDescription: packageDescriptionParts.join(" | "),
      deliveryFee: 0,
      paymentMethod: mapPaymentMethod(paymentMethodFront),
      status: "pending",
      riderId: null,
    };

    console.log("[Fortunix Website] Sending payload:", payload);

    try {
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Sending...";
      }

      const res = await fetch(API_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        console.error("API error:", res.status, text);
        throw new Error(`Server responded with ${res.status}`);
      }

      // Build a message that can be used for Email + WhatsApp
      const notificationText =
        `New Fortunix booking\n\n` +
        `Name: ${fullName}\n` +
        `Type: ${customerType}\n` +
        `Phone: ${phone}\n` +
        (email ? `Email: ${email}\n` : "") +
        `Pickup: ${pickupAddress}\n` +
        `Drop-off: ${dropoffAddress}\n` +
        `Package: ${packageType}\n` +
        `Preferred: ${deliveryDate} ${deliveryTime}\n` +
        (notes ? `Notes: ${notes}\n` : "");

      const encodedBody = encodeURIComponent(notificationText);
      const mailtoLink = `mailto:${OPS_EMAIL}?subject=${encodeURIComponent(
        "New Fortunix Booking",
      )}&body=${encodedBody}`;
      const whatsappLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedBody}`;

      setAlert(
        "success",
        `
          <strong>Thank you!</strong> Your booking has been sent to Fortunix. Our team will contact you shortly to confirm.<br /><br />
          <div class="d-flex flex-wrap gap-2">
            <a href="${whatsappLink}" target="_blank" class="btn btn-success btn-sm">
              Notify us on WhatsApp
            </a>
            <a href="${mailtoLink}" class="btn btn-outline-secondary btn-sm">
              Send Email Notification
            </a>
          </div>
        `,
      );

      bookingForm.reset();
    } catch (err) {
      console.error("Booking submission error:", err);
      setAlert(
        "error",
        "<strong>Sorry!</strong> We couldn't submit your booking right now. Please try again shortly or contact us directly.",
      );
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit Booking";
      }
    }
  });

  // Remove invalid state as user types
  document
    .querySelectorAll(
      "#bookingForm input, #bookingForm textarea, #bookingForm select",
    )
    .forEach((el) => {
      el.addEventListener("input", () => {
        el.classList.remove("is-invalid");
      });
    });
});
