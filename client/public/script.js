// ===============================
// Fortunix Booking Front-End Script
// ===============================

// We are hosted on the same origin as the API,
// so we can call the API using a relative path.
const API_ENDPOINT = "/api/public/bookings";

// Set current year in footer (if span#year exists)
document.addEventListener("DOMContentLoaded", () => {
  const yearSpan = document.getElementById("year");
  if (yearSpan) {
    yearSpan.textContent = new Date().getFullYear();
  }

  const bookingForm = document.getElementById("bookingForm");
  const bookingAlert = document.getElementById("bookingAlert");

  if (!bookingForm) {
    console.warn("bookingForm element not found in DOM.");
    return;
  }

  console.log("[Fortunix] Booking script loaded. API endpoint:", API_ENDPOINT);

  function setAlert(type, message) {
    if (!bookingAlert) return;

    bookingAlert.classList.remove("d-none", "alert-success", "alert-danger");
    bookingAlert.classList.add(
      type === "success" ? "alert-success" : "alert-danger",
    );
    bookingAlert.innerHTML = message;
    bookingAlert.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Map front-end payment text → API enum: "cash" | "transfer" | "pos"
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

  bookingForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    console.log("[Fortunix] Submitting booking form…");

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

    // Basic client-side validation
    requiredIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) {
        console.warn(`Required field #${id} not found in DOM.`);
        return;
      }

      const value = el.value ? el.value.trim() : "";
      if (!value) {
        el.classList.add("is-invalid");
        valid = false;
      } else {
        el.classList.remove("is-invalid");
      }
    });

    if (!valid) {
      const firstInvalid = document.querySelector(".is-invalid");
      if (firstInvalid) {
        firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
        firstInvalid.focus();
      }
      setAlert("error", "<strong>Please fill in all required fields.</strong>");
      return;
    }

    // Collect values
    const fullName = document.getElementById("fullName").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const emailEl = document.getElementById("email");
    const email = emailEl && emailEl.value ? emailEl.value.trim() : "";

    const packageType = document.getElementById("packageType").value.trim();
    const pickupAddress = document.getElementById("pickupAddress").value.trim();
    const dropoffAddress = document
      .getElementById("dropoffAddress")
      .value.trim();
    const deliveryDate = document.getElementById("deliveryDate").value.trim();
    const deliveryTime = document.getElementById("deliveryTime").value.trim();
    const paymentMethodFront = document
      .getElementById("paymentMethod")
      .value.trim();
    const notesEl = document.getElementById("notes");
    const notes = notesEl && notesEl.value ? notesEl.value.trim() : "";

    // Build packageDescription (seen in Fortunix dashboard)
    const packageDescriptionParts = [
      packageType,
      notes ? `Notes: ${notes}` : null,
      `Requested: ${deliveryDate} ${deliveryTime}`,
      email ? `Email: ${email}` : null,
    ].filter(Boolean);

    const packageDescription = packageDescriptionParts.join(" | ");

    const paymentMethodApi = mapPaymentMethod(paymentMethodFront);

    const orderPayload = {
      customerName: fullName,
      customerPhone: phone,
      pickupAddress,
      dropoffAddress,
      packageDescription,
      deliveryFee: 0,
      paymentMethod: paymentMethodApi, // "cash" | "transfer" | "pos"
      status: "pending",
      riderId: null,
    };

    console.log("[Fortunix] Payload being sent:", orderPayload);

    try {
      const response = await fetch(API_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(orderPayload),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        console.error("API error response:", errText);
        throw new Error(
          `Server responded with ${response.status}: ${response.statusText}`,
        );
      }

      setAlert(
        "success",
        "<strong>Thank you!</strong> Your booking has been sent to Fortunix. Our team will contact you shortly to confirm.",
      );

      bookingForm.reset();

      setTimeout(() => {
        if (bookingAlert) {
          bookingAlert.classList.add("d-none");
        }
      }, 6000);
    } catch (error) {
      console.error("Booking submission error:", error);
      setAlert(
        "error",
        "<strong>Sorry!</strong> We couldn't submit your booking right now. Please try again shortly or contact us directly.",
      );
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
