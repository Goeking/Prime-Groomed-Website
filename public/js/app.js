
/* =========================================
   PRIME GROOMED CONCEPT
   Main Frontend JavaScript
========================================= */

document.addEventListener("DOMContentLoaded", () => {

  // 1. Identify the current page
  const currentPage = document.body.dataset.page || "";

  // 2. Shared website header
  const header = document.getElementById("site-header");

  if (header) {
    header.innerHTML = `
      <header class="site-header">
        <div class="container nav">

          <a href="/index.html" class="brand">
            <img src="/assets/logo.png"
                 alt="Prime Groomed Concept">
            <span>PRIME GROOMED<br>CONCEPT</span>
          </a>

          <button class="nav-toggle"
                  type="button"
                  aria-label="Toggle navigation"
                  aria-expanded="false">
            Menu
          </button>

          <nav class="nav-links" aria-label="Main navigation">

            <a href="/index.html"
               ${currentPage === "home" ? 'aria-current="page"' : ""}>
              Home
            </a>

            <a href="/about.html"
               ${currentPage === "about" ? 'aria-current="page"' : ""}>
              About
            </a>

            <a href="/services.html"
                ${currentPage === "services" ? 'aria-current="page"' : ""}>
              Services
            </a>

            <a href="/portfolio.html"
                ${currentPage === "portfolio" ? 'aria-current="page"' : ""}>
              Portfolio
            </a>

            <a href="/contact.html"
               ${currentPage === "contact" ? 'aria-current="page"' : ""}>
              Contact
            </a>

          </nav>
        </div>
      </header>
    `;

    // 3. Mobile navigation
    const toggle = header.querySelector(".nav-toggle");
    const links = header.querySelector(".nav-links");

    toggle.addEventListener("click", () => {
      const isOpen = links.classList.toggle("open");

      toggle.setAttribute(
        "aria-expanded",
        String(isOpen)
      );
    });

    // Close mobile menu after selecting a link
    links.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        links.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // 4. Shared website footer
  const footer = document.getElementById("site-footer");

  if (footer) {
    footer.innerHTML = `
      <footer class="site-footer">
        <div class="container">

          <p>
            <strong>PRIME GROOMED CONCEPT</strong>
          </p>

          <p>
            Research | Data Analytics | Digital Solutions |
            Branding | Creative Services
          </p>

          <p>
            <a href="/index.html">Home</a> |
            <a href="/about.html">About</a> |
            <a href="/services.html">Services</a> |
            <a href="/portfolio.html">Portfolio</a> |
            <a href="/contact.html">Contact</a>
          </p>

          <p>
            A GOEMEDIA brand.
          </p>

          <p>
            &copy; ${new Date().getFullYear()}
            Prime Groomed Concept.
            All rights reserved.
          </p>

        </div>
      </footer>
    `;
  }

  console.log(
    "Prime Groomed Concept frontend loaded:",
    currentPage
  );

});