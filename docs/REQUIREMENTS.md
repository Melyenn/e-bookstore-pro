# E-Bookstore Pro — POC Requirements

**Tech stack:** ReactJS, Node.js/Express, MongoDB (Atlas), Stripe (test mode), EmailJS
**Hosting:** Vercel
**Document type:** Proof of Concept (POC) definition: smallest working scope
**Status:** v3. All open questions resolved (see [Section 6.2](#62-decisions))

---

## 1. Business Objective

Show that a small team can deliver a working online bookstore on the chosen stack by building **one complete buyer journey**: browse as a guest, sign up and verify by email OTP, add books to a cart and pay in Stripe test mode.

The point is to prove the flow and the integrations work, and to show solid frontend craft. Breadth of features and production readiness are not goals.

---

## 2. Demo Context and Audience

| Item | Detail |
|---|---|
| Audience | A customer from **Germany** who is an avid reader |
| Purpose | Technical interview for a **Frontend Developer** position |
| Format | Live on a public **Vercel** URL, so the customer can also try it on their own device |
| What the audience will judge | (1) Whether the journey feels like a real bookstore to someone who buys books often; (2) frontend quality: UI, UX, responsiveness, states, code structure |
| Implications | A rich, believable catalog; prices in **EUR** with German number formatting; polished loading, empty and error states; usable on desktop and mobile |
| Explicitly excluded | **2FA (Google Authenticator)** is not needed |

---

## 3. Hypotheses to Validate

| # | Hypothesis | Validated when |
|---|---|---|
| H1 | Email OTP verification works with EmailJS called from the server | A new user receives an OTP, enters it and gets an account that can log in. Wrong or expired codes are rejected. |
| H2 | A rich mock catalog in MongoDB can drive browsing, search and filtering with acceptable responsiveness | Search and filter results change correctly and feel instant on a catalog of about 60–80 books across 20 genres |
| H3 | Stripe Elements can take a test payment for a total the server computed | A test card payment succeeds and its amount matches the cart total the backend calculated |
| H4 | All pieces connect into one session on the deployed Vercel site without manual steps | The demo scenario (Section 8) runs start to finish on the public URL in one sitting |
| H5 | The UI is good enough to persuade a demanding reader and an interviewer | The reader can find a book they like within a minute without help; the UI works on desktop and mobile with clear loading, empty and error states |

---

## 4. Core Use Cases

| ID | Use case | Actor | Description |
|---|---|---|---|
| UC1 | Browse the catalog | Guest or user | Sees a paginated grid of books showing cover, title, author, genre and price. No login needed. |
| UC2 | Search and filter | Guest or user | Searches by title or author and filters by genre. Results update without a page reload. No login needed. |
| UC3 | Sign up with email OTP | Guest | Enters an email and password, clicks **Send OTP**, enters the code; the account is created, verified and logged in. |
| UC4 | Log in / log out | User | A verified user logs in with email and password, and can log out. |
| UC5 | Add to cart (login required) | Guest → user | A guest who clicks **Add to cart** is sent to log in or sign up. After success they return to where they were and the book is added automatically. |
| UC6 | Manage the cart | User | Removes books, changes quantities and sees the item list, subtotal and total. |
| UC7 | Check out with Stripe | User | Enters a test card in Stripe Elements, clicks **Pay Now** and sees a success or failure message. |

---

## 5. Scope

### 5.1 In Scope (Must Have)

- **Authentication**
  - Email and password sign-up; passwords hashed with bcrypt
  - Email OTP generated, stored and checked **on the server**: 6 digits, expires after about 5 minutes, limited number of attempts
  - OTP email sent through the **EmailJS REST API called from the backend** with the private key
  - OTP used **only at sign-up** to verify the email
  - Login with JWT (httpOnly cookie), and logout
- **Access rules**
  - Guests can browse, search and filter freely
  - **Adding to cart requires login**; the cart page and checkout are protected
  - After login or sign-up, the user returns to the page they came from and the pending book is added
- **Catalog**
  - About 60–80 clean mock books (3–4 per genre), written by us and seeded into MongoDB Atlas from JSON
  - 20 genres (see [5.3](#53-genre-list))
  - Book grid with pagination (for example 12 per page)
- **Search and filter**
  - Keyword search on **title and author** (case-insensitive)
  - Genre filter shown as scrollable chips or a dropdown, with **All** as the default
- **Cart**
  - Kept in client state and localStorage, scoped to the logged-in user
  - Shows item list, subtotal and total
- **Checkout**
  - Stripe test mode, currency **EUR**
  - The server creates a PaymentIntent from the cart, looking up prices itself
  - The client uses Stripe Elements for card number, CVC and expiry
  - A success or failure message is the end of the flow (no order saved, no confirmation email)
- **Frontend quality** (important for the interview)
  - English UI; prices formatted for Germany, for example `14,99 €`
  - Responsive layout for desktop and mobile
  - Loading states (skeletons or spinners), empty states and error states on every screen that fetches data
  - Basic keyboard navigation and visible focus states; alt text on cover images
  - Clean, componentized React code that can be walked through in the interview
- **Deployment** (see [Section 9](#9-deployment-vercel))
  - Frontend and API deployed on Vercel; database on MongoDB Atlas free tier
- **Basic validation and error messages** for bad OTPs, empty carts and declined cards

### 5.2 Out of Scope

| Feature | Reason |
|---|---|
| **2FA with Google Authenticator** (QR code and key) | Not needed, confirmed by stakeholder |
| OTP at every login | OTP is for sign-up verification only |
| Live payments, refunds, tax/VAT, shipping, multiple currencies | Not needed to prove the integration |
| Order history, orders collection, confirmation emails | The Stripe success message ends the flow; the Stripe dashboard is the payment record |
| Stripe webhooks | Client-side confirmation is enough for the demo (known gap for production) |
| Admin panel, book CRUD, inventory and stock checks | The catalog is static mock data |
| Book detail pages, reviews, ratings, wishlists | Not part of the core journey |
| Password reset, social login, email change | Not part of the core journey |
| German-language UI (i18n) | UI is in English |
| CI/CD beyond Vercel's built-in Git deploys, load testing, security hardening beyond the basics | POC only |

### 5.3 Genre List

20 genres, so a frequent reader finds their kind of book. Each book has exactly one genre.

| # | Genre | # | Genre |
|---|---|---|---|
| 1 | Literary Fiction | 11 | Biography & Memoir |
| 2 | Classics | 12 | History |
| 3 | Science Fiction | 13 | Philosophy |
| 4 | Fantasy | 14 | Science & Nature |
| 5 | Mystery & Crime | 15 | Psychology & Self-Help |
| 6 | Thriller & Suspense | 16 | Business & Economics |
| 7 | Romance | 17 | Travel |
| 8 | Historical Fiction | 18 | Cooking & Food |
| 9 | Horror | 19 | Poetry |
| 10 | Young Adult | 20 | German Literature (Deutsche Literatur) |

### 5.4 Mock Data Structure

```json
{
  "id": 1,
  "title": "The Silent Stars",
  "author": "Elena Vance",
  "price": 22.00,
  "currency": "EUR",
  "category": "Science Fiction",
  "cover_image": "url_to_image_1"
}
```

---

## 6. Assumptions and Decisions

### 6.1 Assumptions

- All prices are in **EUR**, and Stripe runs in **test mode only**.
- Books are mock data with placeholder or public-domain covers; the dataset is consistent (no duplicate titles with different authors or prices).
- One genre per book, matching the single `category` field.
- The cart is lost if the browser storage is cleared, which is fine for a demo.
- EmailJS's free tier is enough for demo volume, and its account setting that allows API calls from non-browser applications is turned on.
- Vercel's free (Hobby) plan and MongoDB Atlas's free tier are enough for a non-commercial interview demo.

### 6.2 Decisions

All questions from earlier drafts are now closed.

| # | Topic | Decision |
|---|---|---|
| D1 | OTP security | OTP is generated, stored and checked on the server. Email is sent by calling the EmailJS REST API from the backend with the private key. |
| D2 | When the OTP applies | Sign-up only |
| D3 | Guest access | Guests can browse, search and filter. **Adding to cart requires login**, and so do the cart and checkout. |
| D4 | UI language | English UI with German price formatting |
| D5 | Search fields | Search on title and author; filter on genre |
| D6 | Mock data | We write a clean dataset ourselves |
| D7 | Definition of "done" for payment | A Stripe success message; no saved order, no confirmation email |
| D8 | Demo format | Deployed on **Vercel** with a public URL |
| D9 | Genre list | 20 genres (Section 5.3) |
| D10 | Audience | A German customer who loves reading, for a Frontend Developer interview |
| D11 | 2FA | Not built |

---

## 7. Acceptance Criteria

### 7.1 Authentication

- [ ] Given a new email, when the user clicks **Send OTP**, an email with a 6-digit code arrives within about 30 seconds.
- [ ] The OTP request is made by the backend; no EmailJS private key or OTP value appears in frontend code or network responses.
- [ ] Given the right code within its validity window, the account is created and the user is logged in.
- [ ] Given a wrong or expired code, an error is shown and no account is created. After N failed attempts, a new OTP is required.
- [ ] Passwords are stored hashed (bcrypt).
- [ ] A sign-up with an email that is already registered is rejected with a clear message.
- [ ] A registered user can log in with email and password, and log out.

### 7.2 Access Rules

- [ ] A guest can browse, search and filter without being asked to log in.
- [ ] When a guest clicks **Add to cart**, they are sent to log in or sign up.
- [ ] After logging in or signing up, the user returns to the page they were on and the book they clicked is in the cart.
- [ ] Opening the cart or checkout URL directly while logged out redirects to login.

### 7.3 Catalog

- [ ] The home page shows books in a paginated grid, each with cover, title, author, genre and price.
- [ ] The catalog has about 60–80 books, and every one of the 20 genres has at least 3 books.
- [ ] Moving between pages shows different books, and the page count matches the catalog size.
- [ ] Prices display in German format, for example `14,99 €`.

### 7.4 Search and Filter

- [ ] Typing a partial title or author (case-insensitive) narrows the results.
- [ ] All 20 genres are selectable. Choosing a genre shows only books in that genre. Choosing **All** removes the filter.
- [ ] Search and filter work together, and pagination resets to page 1.
- [ ] No results shows an empty-state message.

### 7.5 Cart

- [ ] Add, remove and change-quantity actions update the subtotal and total immediately and correctly.
- [ ] The cart survives a page refresh for the same logged-in user.
- [ ] With an empty cart, the **Checkout** button is disabled.

### 7.6 Checkout

- [ ] The amount charged is calculated **on the server** from book IDs and quantities, in EUR. Prices sent from the client are ignored.
- [ ] Test card `4242 4242 4242 4242` succeeds: a success screen appears, the cart is cleared and the payment shows in the Stripe test dashboard with the matching amount in EUR.
- [ ] Decline test card `4000 0000 0000 0002` shows an error and keeps the cart.
- [ ] Card data goes only to Stripe Elements and never touches our server.

### 7.7 Frontend Quality

- [ ] Every screen works at desktop (≥ 1280 px) and mobile (≈ 375 px) widths without horizontal scrolling or overlapping elements.
- [ ] Every data fetch shows a loading state, and every failure shows a readable error message instead of a blank screen.
- [ ] All interactive elements can be reached and used with the keyboard and show a visible focus state.
- [ ] Every cover image has alt text (title and author).

### 7.8 Deployment

- [ ] The app is reachable on a public Vercel URL over HTTPS.
- [ ] All secrets (MongoDB URI, JWT secret, Stripe secret key, EmailJS private key) are set as Vercel environment variables and are not committed to Git.
- [ ] Every acceptance criterion above passes on the deployed URL, not only locally.

---

## 8. Minimum Demo Scenario (about 6–8 minutes)

1. Open the **Vercel URL** as a guest on desktop. Show the catalog grid with euro prices. Go to page 2 and back.
2. Scroll through the genre list. Filter by **German Literature**, then by **Fantasy**, then search inside that filter. Search for a title that doesn't exist to show the empty state.
3. Click **Add to cart** on a book. Get redirected to sign-up because you are not logged in.
4. Enter an email and password and click **Send OTP**.
5. Open the inbox and show the email. Enter a **wrong code** to show it is rejected, then the right one.
6. Land back on the catalog, already logged in, with the book in the cart.
7. Add a second book, raise one quantity to 2 and show the total update.
8. Go to checkout. Enter the **decline card** to show the error, then enter `4242…` and pay.
9. Show the success screen and the empty cart. Open the **Stripe test dashboard** and show the payment with the same amount in EUR.
10. Log out, then log back in with email and password.
11. Ask the customer to open the same URL on their phone to see the mobile layout.
12. *(Interview)* Walk through the React component structure and how routing guards, state, data fetching and error handling are organized.

**The end-to-end flow passes** if steps 1–11 work on the deployed URL without intervention, which validates H1 to H5.

---

## 9. Deployment (Vercel)

| Part | Where | Notes |
|---|---|---|
| React frontend | Vercel (static build) | Connected to the Git repository; every push to `main` redeploys |
| Express API | Vercel Serverless Functions (`/api/*`) | Same project, so there is no CORS setup and cookies work on one domain |
| Database | MongoDB Atlas (free M0 cluster) | Network access must allow Vercel (Vercel's IPs change, so allow all IPs for the POC) |
| Payments | Stripe test mode | Publishable key on the frontend; secret key only in the API |
| Email | EmailJS REST API | Called from the API with the private key |

**Things to watch on serverless:**
- No in-memory state. OTPs, attempt counters and sessions must live in MongoDB or in the JWT.
- Reuse the MongoDB connection between function calls, to avoid opening too many connections.
- Cold starts can make the first request slow. Open the site a few minutes before the demo to warm it up.

**Environment variables:** `MONGODB_URI`, `JWT_SECRET`, `STRIPE_SECRET_KEY`, `VITE_STRIPE_PUBLISHABLE_KEY` (or the equivalent for your build tool), `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY`, `EMAILJS_PRIVATE_KEY`.

---

## 10. Suggested Build Order

Each step can be demoed on its own:

1. Project skeleton deployed to Vercel and connected to MongoDB Atlas (deploy early so problems surface early)
2. Mock dataset (20 genres, 60–80 books) and catalog grid
3. Search and genre filter
4. OTP sign-up, login and logout
5. Protected add-to-cart flow and cart
6. Stripe checkout (EUR)
7. Frontend polish: responsive layout, loading/empty/error states, keyboard and focus
8. Full demo rehearsal on the deployed URL, on desktop and phone
