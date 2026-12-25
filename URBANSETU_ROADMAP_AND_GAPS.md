# UrbanSetu — Feature Inventory, Gap Analysis & Implementation Roadmap

**Generated:** December 24, 2026  
**Scope:** Backend (`api/`), Web Frontend (`web/`), and Expo Mobile App (`mobile/`)

---

## 1. Current Feature Inventory (Implemented)

### A. Property Marketplace, Discovery & AI
- **Core Listings & Lifecycle:** Buy/rent property CRUD, availability locks (`booking_pending`, `awaiting_payment`, `contract_in_progress`, `active_rental`, `sale_in_progress`, `admin_hold`, `sold`), soft-delete & restoration (`MyDeletedListings`, `AdminDeletedListings`, `RestoreProperty`), and ownership audit trails (`AdminOwnershipLogs`, `PropertyOwnershipLogs`).
- **Immersive Media:** Multi-image galleries, direct Cloudinary video uploads, 360° virtual tours (`VirtualTourViewer` via `react-photo-sphere-viewer`), drone/VR URLs, short-link embeds (`/i/:token`, `/v/:token`), and watermarked/progress-tracked downloads.
- **SetuAI Assistant:** Groq-powered assistant (`openai/gpt-oss-120b` + `qwen/qwen3.6-27b` vision), voice input/speech-to-text (`speechToText.route.js`), `@property` mentions, shareable chat snapshots (`SharedChatView.jsx`), guest-to-user chat import, and scheduled AI task reminders (`RemindersPage.jsx`).
- **Sentinel Live & Smart Insights:** Vector semantic search (`vectorSearchService.js`), personalized Sentinel interaction sync (`sentinel.route.js`, `AdvancedAIRecommendations.jsx`), ESG scoring & analytics (`AdminESGAnalytics.jsx`), fraud detection (`fraudDetectionService.js`), and smart price/rent predictions (`EnhancedSmartPriceInsights.jsx`).
- **Buyer/Renter Tools:** Property comparison (up to 4 properties), Mapbox multi-stop Route Planner (`RoutePlanner.jsx`), Investment/ROI/Mortgage calculators (`InvestmentTools.jsx`), Market Trends (`MarketTrends.jsx`), Watchlist (`Watchlist.jsx`), Wishlist (`WishList.jsx`), and Price Drop Alerts (`priceDropAlert.route.js`).

### B. Rentals, Rent-Lock & FinTech
- **Rent-Lock Contracts:** Rental agreements, AI legal clause drafting (`legalAssistant.controller.js`), digital signing, PDF downloads, and Move-In/Move-Out inspection checklists (`RentalContracts.jsx`, `AdminRentalContracts.jsx`).
- **Payments, Wallet & Loans:** Razorpay & PayPal integration (`payment.route.js`), Rent Wallet (`RentWallet.jsx`), Monthly Rent (`PayMonthlyRent.jsx`), Refunds (`RefundManagement.jsx`), Rental Loans (`RentalLoans.jsx`, `AdminRentalLoans.jsx`), Rental Ratings (`RentalRatings.jsx`), and Dispute Resolution (`DisputeResolution.jsx`, `AdminDisputeResolution.jsx`).

### C. Communication, Community & Engagement
- **Appointments, Chat & Calling:** Property visit bookings (`MyAppointments.jsx`), real-time Socket.IO messaging (`preBookingChat.route.js`), and peer-to-peer WebRTC audio/video calls (`simple-peer` + TURN via `turn.route.js`, `CallRoom.jsx`, `CallHistory.jsx`).
- **Community Hub:** Categorized forum (`Community.jsx`, `AdminCommunity.jsx`) with Markdown posts, image/video uploads, `@property` tagging, privacy-masked profiles (`Private` / `Friends Only`), nested comments/replies, moderation controls, and reporting.
- **Engagement & Automation:** SetuCoins rewards & leaderboard (`Rewards.jsx`, `Leaderboard.jsx`), Year in Review (`YearInReview.jsx`), seasonal festival effects & schedulers (`api/schedulers/`), Help Center (`HelpCenter.jsx`), Blogs & Guides, and OTP-verified newsletter subscriptions.

### D. Security, Governance & Admin Operations
- **Trust & Identity:** OTP + password auth, OAuth, password/OTP lockout moderation (`AdminOtpModeration.jsx`), MetaMask Blockchain Trust Layer, Policy Consent Gate (`PolicyConsentGate.jsx`), Device/Session Management (`DeviceManagement.jsx`, `SessionAuditLogs.jsx`), and Security Intelligence (`SecurityIntelligence.jsx`).
- **Operations & Monitoring:** Cloudinary pool management, S3/Cloudinary deployment portal, Client Error Monitoring, Sponsor/UTM Marketing Intelligence (`AdminSponsorIntelligence.jsx`), and On-Demand Services (`OnDemandServices.jsx`).

---

## 2. Identified Gaps & Lagging Areas

| # | Area | Current State / Gap | Priority |
|---|---|---|---|
| 1 | **Saved Searches & Alert Management** | ✅ **Implemented:** Full CRUD routes (`/api/saved-searches`), `/user/saved-searches` & `/admin/saved-searches` UI (`SavedSearches.jsx`), "Save Search" flow in `Search.jsx`, live match previews, and frequency-aware email alerts (`engagementService.js`). | High (Quick Win — Completed) |
| 2 | **Map-Based Property Search** | ✅ **Implemented:** Split-screen & full Mapbox GL view (`PropertySearchMap.jsx`) in `Search.jsx`, `PublicSearch.jsx`, and `AdminExplore.jsx` with price-pin clustering, bounds filtering, radius search, and custom polygon area draw, plus interactive `ListingLocationMap.jsx` on `Listing.jsx`. | High (Completed) |
| 3 | **Live Nearby POIs & Transit Scores** | ✅ **Implemented:** Live OpenStreetMap Overpass + Mapbox/Google POI & Transit engine (`realTimeDataService.js`, `GET /api/analytics/property/:id/nearby-transit`) with 0–100 Transit & Walkability scores, commute estimates, `TransitScoreCard.jsx`, and synchronized map POI plotting (`ListingLocationMap.jsx`), replacing hash-based mock fallbacks. | Medium-High (Completed) |
| 4 | **Expo Mobile Screen Parity** | ✅ **Implemented (Core User Parity):** Built 13 full production screens (`saved-searches`, `rental-contracts`, `rent-wallet`, `rental-loans`, `dispute-resolution`, `payments`, `pay-monthly-rent`, `property-verification`, `rental-ratings`, `on-demand-services`, `rewards`, `leaderboard`, `market-trends`), replaced 16 duplicate alias stubs with `<Redirect />`, wired `profile.tsx` / `search.tsx` / `notifications.tsx`; 15 secondary utility/legal/viewer stubs & admin mobile parity remain. | High (Core User Parity Done) |
| 5 | **Automated Testing & CI Safety** | ✅ **Implemented:** Configured Vitest + Supertest (`api/tests/`, 5 suites / 24 tests), Web Vitest + React Testing Library (`web/src/__tests__/`, 3 suites / 10 tests), Playwright E2E smoke suite (`web/e2e/smoke.spec.js`, 4 specs), and GitHub Actions CI (`.github/workflows/ci.yml`) covering API tests, Web tests & build, Mobile `tsc`, and Playwright E2E. | High (Completed) |
| 6 | **PWA Service Worker & Web Push** | `manifest.json` and Expo/FCM mobile push exist, but web lacks a Service Worker (`sw.js`), offline fallback, and browser Web Push subscriptions. | Medium |
| 7 | **Real Banking / KYC / e-Sign Rails** | Rent Auto-Debit, Rental Loans, Aadhaar/PAN verification, and RERA checks are DB-modeled without live UPI AutoPay mandates, Aadhaar e-Sign, or RERA registry verification. | Medium |
| 8 | **Monetization & Promoted Listings** | ✅ **Implemented:** Full Promotion Catalog (`spotlight_7`, `featured_15`, `homepage_30`), Paid Agent Tiers (`free`, `pro`, `elite` with Boost Credits & 20–40% discounts), Razorpay/PayPal/SetuCoins/Credits checkout (`monetization.controller.js`, `PromotionCheckoutModal.jsx`), priority search/agent ranking, click/CTR telemetry, expiry scheduler (`promotionExpiryScheduler.js`), and ROI dashboard in `AdminSponsorIntelligence.jsx`. | Medium (Completed) |
| 9 | **In-Memory Reset Token Store (`auth.controller.js`)** | One legacy token-reset path still uses an in-memory `Map` with `// TODO: Send reset email with token`. | Low-Medium |
| 10 | **2D Floor Plans (Persistent Compare Done)** | ✅ **Compare Implemented:** Login-protected Persistent Compare Tray (`CompareTray.jsx`, Redux `compareSlice`), `/user/compare` & `/admin/compare` with Rent-vs-Buy break-even math (`compareFinance.js`), and `jsPDF` export. Structured `floorPlans[]` for 2D floor plans still remains. | Low-Medium |

---

## 3. Prioritized Implementation Roadmap

### Phase 1 — Quick Wins (Complete Wired Skeletons & Search Experience)
1. **Saved Searches & Automated Alerts End-to-End** — *Status: **Implemented***
   - Backend: `api/routes/savedSearch.route.js` & `api/controllers/savedSearch.controller.js` (`GET/POST/PATCH/DELETE`, live match preview, updated `SavedSearch` schema & `engagementService.js` matching).
   - Frontend: `/user/saved-searches` (`SavedSearches.jsx` + `SavedSearchesSkeleton.jsx`), "Save Search" modal & button in `Search.jsx`, navigation link in `Header.jsx`.
2. **Interactive Map View on `Search.jsx`, `PublicSearch.jsx`, `AdminExplore.jsx` & `Listing.jsx`** — *Status: **Implemented***
   - Shared Mapbox components (`PropertySearchMap.jsx`, `ListingLocationMap.jsx`) + spatial helpers (`mapboxPropertyCoords.js`) with clustered price pins, map-bounds filtering, radius filter circles, custom area polygon drawing, and privacy-respecting location views + POI overlays on `Listing.jsx`.
3. **Live Nearby POIs & Transit Score (`Listing.jsx`)** — *Status: **Implemented***
   - Upgraded `realTimeDataService.js` + `analytics.route.js` (`/api/analytics/property/:id/nearby-transit`) with live OSM Overpass + Mapbox/Google POI aggregation, 0–100 Transit & Walkability scores, and `TransitScoreCard.jsx` synced with `ListingLocationMap.jsx`.
4. **Persistent Compare Tray & PDF Export** — *Status: **Implemented***
   - Global persisted Redux slice (`web/src/redux/compare/compareSlice.js`) + `ListingItem.jsx` toggle + floating `CompareTray.jsx` across routes + `Listing.jsx` sync.
   - Dedicated login-protected `/user/compare` & `/admin/compare` (`CompareProperties.jsx`) with side-by-side matrix, interactive Rent-vs-Buy wealth break-even simulator (`compareFinance.js`), and branded `jsPDF` export.

### Phase 2 — Core FinTech, Monetization & Omnichannel Engagement
5. **Promoted / Featured Listings & Agent Tiers** — *Status: **Implemented***
   - Backend: `api/services/monetizationCatalog.js`, `api/models/promotionOrder.model.js`, `api/controllers/monetization.controller.js`, `api/routes/monetization.route.js`, `api/schedulers/promotionExpiryScheduler.js`, plus boosted priority sorting in `listing.controller.js` (`?promoted=true`) and `agent.controller.js`.
   - Frontend: `PromotionCheckoutModal.jsx` (Razorpay/PayPal/SetuCoins/Boost Credits), `MyListings.jsx` boost controls, `AgentDashboard.jsx` tier & ROI ledger, `AgentCard.jsx` Pro/Elite badges, `ListingItem.jsx` Spotlight badges + click tracking, `Search.jsx`/`PublicSearch.jsx` Featured filter, `PublicHome.jsx` Spotlight strip, and `AdminSponsorIntelligence.jsx` revenue & CTR ROI dashboard.
6. **PWA Service Worker & Browser Web Push** (`sw.js`, VAPID Web Push subscription in `Settings.jsx`).
7. **Calendar Integration (`.ics` + Google Calendar) & Real AutoPay / e-Sign Webhooks**.

### Phase 3 — Mobile Parity & Engineering Quality
8. **Convert Top 10 Mobile Stub Screens** — *Status: **Implemented (13 Core Screens + 16 Alias Redirects)***
   - Converted/created `rental-contracts`, `rent-wallet`, `rental-loans`, `dispute-resolution`, `payments`, `pay-monthly-rent`, `property-verification`, `rental-ratings`, `on-demand-services`, `saved-searches`, `rewards`, `leaderboard`, and `market-trends`, backed by shared `MobileScreenHeader.tsx` and live API integrations, plus `<Redirect />` cleanup and `profile.tsx` / `search.tsx` / `notifications.tsx` navigation wiring (15 secondary utility/legal stubs remain).
9. **Automated Test Suite** — *Status: **Implemented***
   - Backend (`api/tests/`): Vitest + Supertest unit and Express route integration suites covering JWT token/session cookies, rate limiting, saved-search queries & creation, live POI/Transit/Walkability scoring, and authenticated HTTP endpoints (`npm run test:api`).
   - Web (`web/src/__tests__/` & `web/e2e/`): Vitest + Testing Library unit/component suites (`mapboxPropertyCoords`, `addressMasking`, `TransitScoreCard`) + Playwright Chromium E2E smoke tests (`npm --prefix web run test:e2e`), wired into `.github/workflows/ci.yml`.
