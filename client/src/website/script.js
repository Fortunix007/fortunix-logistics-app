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
  // BOOKING FORM LOGIC - Enhanced with Live Pricing
  // ===============================

  const bookingForm = document.getElementById("bookingForm");
  const bookingAlert = document.getElementById("bookingAlert");
  let submitBtn = bookingForm ? bookingForm.querySelector('button[type="submit"]') : null;

  if (!bookingForm) {
    console.warn("[Fortunix Website] bookingForm not found.");
    return;
  }

  const originalButtonHTML = submitBtn ? submitBtn.innerHTML : "";
  let currentPriceEstimate = null;

  console.log("[Fortunix Website] Script loaded. API:", API_ENDPOINT);

  function setAlert(type, message) {
    if (!bookingAlert) return;
    bookingAlert.classList.remove("d-none", "alert-success", "alert-danger", "alert-info");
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

  function formatCurrency(amount) {
    return "₦" + Math.round(amount).toLocaleString("en-NG");
  }

  // ========== LIVE PRICE ESTIMATION ==========
  async function updatePriceEstimate() {
    const pickupAddress = document.getElementById("pickupAddress")?.value?.trim() || "";
    const dropoffAddress = document.getElementById("dropoffAddress")?.value?.trim() || "";
    const packageSize = document.getElementById("packageSize")?.value || "";
    const serviceType = document.getElementById("serviceType")?.value || "standard";

    const priceSection = document.getElementById("priceEstimateSection");
    
    if (!pickupAddress || !dropoffAddress || !packageSize) {
      if (priceSection) priceSection.style.display = "none";
      currentPriceEstimate = null;
      return;
    }

    try {
      const res = await fetch("/api/public/estimates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pickupAddress,
          dropoffAddress,
          packageSize,
          serviceType
        })
      });

      if (!res.ok) throw new Error("Estimate failed");
      
      const data = await res.json();
      
      if (!data.success || !data.priceBreakdown) {
        throw new Error("Invalid estimate response");
      }
      
      const breakdown = data.priceBreakdown;
      
      const total = typeof breakdown.total === 'number' ? breakdown.total : 0;
      const distanceKm = typeof breakdown.estimatedDistanceKm === 'number' ? breakdown.estimatedDistanceKm : 0;
      const baseFare = typeof breakdown.baseFare === 'number' ? breakdown.baseFare : 0;
      const distanceCharge = typeof breakdown.distanceCharge === 'number' ? breakdown.distanceCharge : 0;
      const packageSurcharge = typeof breakdown.packageSurcharge === 'number' ? breakdown.packageSurcharge : 0;
      const serviceMultiplier = typeof breakdown.serviceMultiplier === 'number' ? breakdown.serviceMultiplier : 1;
      
      currentPriceEstimate = {
        totalPrice: total,
        distanceKm: distanceKm,
        breakdown
      };

      if (priceSection) {
        priceSection.style.display = "block";
        document.getElementById("priceEstimateValue").textContent = formatCurrency(total);
        document.getElementById("priceEstimateDistance").textContent = `~${distanceKm.toFixed(1)} km`;
        
        document.getElementById("breakdownBase").textContent = formatCurrency(baseFare);
        document.getElementById("breakdownDistance").textContent = formatCurrency(distanceCharge);
        document.getElementById("breakdownPackage").textContent = formatCurrency(packageSurcharge);
        document.getElementById("breakdownService").textContent = serviceMultiplier > 1 ? `${serviceMultiplier}x (Express)` : "1x (Standard)";
      }
    } catch (err) {
      console.log("[Fortunix] Price estimate unavailable:", err.message);
      if (priceSection) priceSection.style.display = "none";
      currentPriceEstimate = null;
    }
  }

  // Debounced price estimation
  let priceTimeout = null;
  function debouncedPriceUpdate() {
    if (priceTimeout) clearTimeout(priceTimeout);
    priceTimeout = setTimeout(updatePriceEstimate, 500);
  }

  // Listen for changes to trigger price update
  ["pickupAddress", "dropoffAddress", "packageSize", "serviceType"].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", debouncedPriceUpdate);
      el.addEventListener("change", debouncedPriceUpdate);
    }
  });

  // Set minimum date to today
  const deliveryDateEl = document.getElementById("deliveryDate");
  if (deliveryDateEl) {
    const today = new Date().toISOString().split("T")[0];
    deliveryDateEl.setAttribute("min", today);
    deliveryDateEl.value = today;
  }

  // ========== FORM SUBMISSION ==========
  bookingForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const requiredIds = [
      "pickupName", "pickupPhone", "pickupAddress",
      "dropoffName", "dropoffPhone", "dropoffAddress",
      "packageType", "packageSize", "serviceType",
      "deliveryDate", "deliveryTime", "paymentMethod"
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

    const pickupName = getVal("pickupName");
    const pickupPhone = getVal("pickupPhone");
    const pickupAddress = getVal("pickupAddress");
    const dropoffName = getVal("dropoffName");
    const dropoffPhone = getVal("dropoffPhone");
    const dropoffAddress = getVal("dropoffAddress");
    const packageType = getVal("packageType");
    const packageSize = getVal("packageSize");
    const serviceType = getVal("serviceType");
    const deliveryDate = getVal("deliveryDate");
    const deliveryTime = getVal("deliveryTime");
    const paymentMethod = getVal("paymentMethod");
    const email = getVal("email");
    const notes = getVal("notes");

    const payload = {
      pickupContact: {
        name: pickupName,
        phone: pickupPhone
      },
      pickupAddress,
      dropoffContact: {
        name: dropoffName,
        phone: dropoffPhone
      },
      dropoffAddress,
      packageDescription: packageType,
      packageSize,
      serviceType,
      paymentMethod,
      deliveryNotes: notes || null,
      preferredPickupTime: deliveryDate && deliveryTime ? `${deliveryDate}T${deliveryTime}:00` : null,
      customerEmail: email || null
    };

    console.log("[Fortunix Website] Sending payload:", payload);

    try {
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span> Booking...';
      }

      const res = await fetch(API_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        console.error("API error:", res.status, text);
        throw new Error(`Server responded with ${res.status}`);
      }

      const orderData = await res.json();
      const trackingNumber = orderData.trackingNumber || orderData.orderNumber || "";
      const estimatedPrice = formatCurrency(currentPriceEstimate?.totalPrice || orderData.deliveryFee || 0);

      const notificationText =
        `New Fortunix Booking\n\n` +
        `Tracking: ${trackingNumber}\n` +
        `Sender: ${pickupName} (${pickupPhone})\n` +
        `Pickup: ${pickupAddress}\n` +
        `Recipient: ${dropoffName} (${dropoffPhone})\n` +
        `Delivery: ${dropoffAddress}\n` +
        `Package: ${packageType} (${packageSize})\n` +
        `Service: ${serviceType === 'express' ? 'Express' : 'Standard'}\n` +
        `Estimated: ${estimatedPrice}\n` +
        `Scheduled: ${deliveryDate} ${deliveryTime}\n` +
        (notes ? `Notes: ${notes}\n` : "") +
        (email ? `Email: ${email}\n` : "");

      const encodedBody = encodeURIComponent(notificationText);
      const whatsappLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedBody}`;
      const mailtoLink = `mailto:${OPS_EMAIL}?subject=${encodeURIComponent("New Fortunix Booking - " + trackingNumber)}&body=${encodedBody}`;

      setAlert(
        "success",
        `
          <div class="d-flex align-items-start gap-3">
            <i class="bi bi-check-circle-fill text-success fs-3"></i>
            <div>
              <strong class="d-block mb-2">Booking Confirmed!</strong>
              ${trackingNumber ? `<p class="mb-2"><strong>Tracking Number:</strong> <code class="bg-light px-2 py-1 rounded">${trackingNumber}</code></p>` : ''}
              <p class="mb-2">Estimated Price: <strong>${estimatedPrice}</strong></p>
              <p class="mb-3 small text-muted">Our team will contact you shortly to confirm pickup. Save your tracking number to monitor delivery status.</p>
              <div class="d-flex flex-wrap gap-2">
                <a href="${whatsappLink}" target="_blank" class="btn btn-success btn-sm">
                  <i class="bi bi-whatsapp"></i> Send to WhatsApp
                </a>
                <a href="${mailtoLink}" class="btn btn-outline-secondary btn-sm">
                  <i class="bi bi-envelope"></i> Email Details
                </a>
              </div>
            </div>
          </div>
        `
      );

      bookingForm.reset();
      document.getElementById("priceEstimateSection").style.display = "none";
      currentPriceEstimate = null;
      
      if (deliveryDateEl) {
        const today = new Date().toISOString().split("T")[0];
        deliveryDateEl.value = today;
      }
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
        `
      );
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalButtonHTML;
      }
    }
  });

  // Remove invalid state as user types
  document.querySelectorAll("#bookingForm input, #bookingForm textarea, #bookingForm select").forEach((el) => {
    el.addEventListener("input", () => {
      el.classList.remove("is-invalid");
    });
  });
});
