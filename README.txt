BRICKBUILDERS WEBSITE

Open this folder in VS Code. Live Server can preview the static page, but it does not run the Vercel email API. Use `npx vercel dev` to test the website and `/api/contact` together.

HOW THE SITE IS PUT TOGETHER
There is no build step. index.html, css/style.css and js/script.js are the public site; admin.html, css/admin.css and js/admin.js are the admin page, which also uses css/style.css.

    fonts/          Marcellus and Archivo (self-hosted)
    images/site/    Optimised photographs used by the page design itself
    images/         Photographs and videos used by the project gallery

Each project has its own link in the form /#project/<project id>. If /api/projects cannot be reached, the site shows FALLBACK_PROJECTS from js/script.js. When CSS or JS changes, update the ?v= value in index.html and admin.html so returning visitors get the new files.

TESTIMONIALS
The comments are illustrative samples and are labelled as such on the page. Replace them in index.html with approved customer feedback, then remove the note.

COLOURS
All colours are set once, in :root at the top of css/style.css. The public site uses no JavaScript libraries. Animation is CSS plus small functions in js/script.js, and is switched off for visitors who prefer reduced motion.

HERO LIGHTS
The glows in the hero sit on the light fittings in images/site/hero-home.webp. If that picture changes, update the left/top percentages in .hero-lights in index.html.

PROJECT FILTERS
Projects with design, elevation, plan or 3D in their name appear under "Designs"; all others appear under "On site".

CONTACT FORM ON VERCEL
The contact form sends to the Vercel function at /api/contact. To enable email delivery, add these environment variables in Vercel Project Settings > Environment Variables, then redeploy:

    SMTP_HOST       Your email provider's SMTP server
    SMTP_PORT       SMTP port, commonly 465 or 587
    SMTP_SECURE     true for port 465; false for port 587
    SMTP_USER       SMTP account username
    SMTP_PASS       SMTP password or provider-specific app password
    CONTACT_EMAIL   Recipient address (BRICKBUILDERS inbox)
    SMTP_FROM       Optional sender address; defaults to SMTP_USER

For Gmail SMTP, use smtp.gmail.com, port 465, SMTP_SECURE=true, your Gmail address as SMTP_USER, and a Google App Password as SMTP_PASS. Do not put email passwords in website code or commit them. The API endpoint cannot send mail until the SMTP settings are configured in Vercel.

For local end-to-end testing, link this folder to the Vercel project and pull its development environment variables with `vercel env pull .env.development.local`. The local environment file is ignored by Git.

PRIVATE PROJECT UPLOADS
After deploying the project, open /admin.html on the website to sign in and add projects. Uploaded photos are public because they appear in the public project gallery; only the upload controls and API are password-protected.

Create a Vercel Blob store for the project:

    1. Open the Vercel project's Storage tab and create a Blob store.
    2. Choose Public access, since visitors need to load the project photos.
    3. Connect the store to this project and enable Production (and Preview/Development if needed).
    4. Vercel adds BLOB_READ_WRITE_TOKEN to the selected environment(s).

Add these two Secret environment variables in Vercel:

    ADMIN_PASSWORD         A private password with at least 8 characters (longer is safer)
    ADMIN_SESSION_SECRET   A separate random secret with at least 32 characters

Generate separate random values locally with `openssl rand -base64 32`. Save ADMIN_PASSWORD in a password manager so it can be used to sign in at /admin.html. Never put either secret in website code or chat. Redeploy after adding environment variables.

The admin page supports up to 12 slides per project. Projects 1–4 start from the existing website images/videos and are loaded into the same editable project list as uploads. In "Manage existing projects", select a project to rename it, add JPEG/PNG/WebP photos, delete a slide, or delete the entire project. Deleting an existing project keeps it deleted across deployments. Unused uploaded Blob images are cleaned up in the background; deployed static media is removed from the gallery but remains in deployment files. Images are resized in the browser when needed. The homepage loads every project from the project API.
