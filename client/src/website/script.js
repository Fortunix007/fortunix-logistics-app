// ===============================
// Fortunix Booking Front-End Script
// Hosted at: /website
// ===============================

// API endpoint on the SAME app
const API_ENDPOINT = "/api/public/bookings";

// Contact details for notifications
const OPS_EMAIL = "ops@fortunix.com";
const WHATSAPP_NUMBER = "2348145834720"; // Nigeria WhatsApp format

// ===============================
// SMOOTH SCROLLING & NAVBAR ACTIVE STATES
// ===============================

document.addEventListener("DOMContentLoaded", () => {
  // Set current year in footer
  const yearSpan = document.getElementById("year");
  if (yearSpan) {
    yearSpan.textContent = new Date().getFullYear();
  }

  // ========== SMOOTH SCROLLING ==========
  // All navigation links with hash anchors
  const navLinks = document.querySelectorAll('a[href^="#"]');
  navLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      const href = link.getAttribute("href");
      if (href === "#" || href === "#top") {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const targetId = href.substring(1);
      const targetElement = document.getElementById(targetId);

      if (targetElement) {
        e.preventDefault();
        targetElement.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  // ========== STICKY NAVBAR SHADOW ON SCROLL ==========
  const navbar = document.getElementById("mainNavbar");
  let lastScrollTop = 0;

  window.addEventListener("scroll", () => {
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;

    // Add shadow when scrolled
    if (scrollTop > 50) {
      navbar.classList.add("scrolled");
    } else {
      navbar.classList.remove("scrolled");
    }

    lastScrollTop = scrollTop;
  });

  // ========== ACTIVE NAVBAR LINK HIGHLIGHTING ==========
  // Use Intersection Observer to highlight active section
  const sections = document.querySelectorAll("section[id]");
  const navItems = document.querySelectorAll(".nav-link");

  const observerOptions = {
    root: null,
    rootMargin: "-20% 0px -70% 0px", // Trigger when section is in middle of viewport
    threshold: 0,
  };

  const observerCallback = (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const sectionId = entry.target.getAttribute("id");

        // Remove active class from all nav links
        navItems.forEach((item) => {
          item.classList.remove("active");
        });

        // Add active class to corresponding nav link
        const activeLink = document.querySelector(
          `.nav-link[href="#${sectionId}"]`,
        );
        if (activeLink) {
          activeLink.classList.add("active");
        }
      }
    });
  };

  const observer = new IntersectionObserver(observerCallback, observerOptions);

  sections.forEach((section) => {
    observer.observe(section);
  });

  // ========== FAQ ACCORDION ==========
  const faqQuestions = document.querySelectorAll(".faq-question");

  faqQuestions.forEach((question) => {
    question.addEventListener("click", () => {
      const answer = question.nextElementSibling;
      const isOpen = answer.classList.contains("show");

      // Close all other FAQs
      document.querySelectorAll(".faq-answer").forEach((item) => {
        item.classList.remove("show");
      });
      document.querySelectorAll(".faq-question").forEach((item) => {
        item.classList.remove("active");
      });

      // Toggle current FAQ
      if (!isOpen) {
        answer.classList.add("show");
        question.classList.add("active");
      }
    });
  });

  // ========== SCROLL TO TOP BUTTON ==========
  const scrollToTopBtn = document.getElementById("scrollToTop");

  if (scrollToTopBtn) {
    window.addEventListener("scroll", () => {
      if (window.pageYOffset > 400) {
        scrollToTopBtn.classList.add("visible");
      } else {
        scrollToTopBtn.classList.remove("visible");
      }
    });

    scrollToTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // ===============================
  // BOOKING FORM LOGIC (DO NOT MODIFY)
  // ===============================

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

  // Capture the original button HTML to restore it after submission
  const originalButtonHTML = submitBtn ? submitBtn.innerHTML : "";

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
        submitBtn.innerHTML =
          '<span class="spinner-border spinner-border-sm me-2"></span> Sending...';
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
          <div class="d-flex align-items-start gap-3">
            <i class="bi bi-check-circle-fill text-success fs-3"></i>
            <div>
              <strong class="d-block mb-2">Booking Submitted Successfully!</strong>
              <p class="mb-3">Thank you! Your booking has been sent to Fortunix. Our operations team will contact you shortly to confirm details and pricing.</p>
              <div class="d-flex flex-wrap gap-2">
                <a href="${whatsappLink}" target="_blank" class="btn btn-success btn-sm">
                  <i class="bi bi-whatsapp"></i> Notify via WhatsApp
                </a>
                <a href="${mailtoLink}" class="btn btn-outline-secondary btn-sm">
                  <i class="bi bi-envelope"></i> Send Email
                </a>
              </div>
            </div>
          </div>
        `,
      );

      bookingForm.reset();
    } catch (err) {
      console.error("Booking submission error:", err);
      setAlert(
        "error",
        `
          <div class="d-flex align-items-start gap-3">
            <i class="bi bi-exclamation-triangle-fill text-danger fs-3"></i>
            <div>
              <strong class="d-block mb-2">Submission Failed</strong>
              <p class="mb-2">We couldn't submit your booking right now. Please try again or contact us directly.</p>
              <a href="https://wa.me/${WHATSAPP_NUMBER}" target="_blank" class="btn btn-outline-success btn-sm">
                <i class="bi bi-whatsapp"></i> Contact Us on WhatsApp
              </a>
            </div>
          </div>
        `,
      );
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalButtonHTML;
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
