# AI Usage Record

## AI Tools Used

- GitHub Copilot and the Copilot SDK in VS Code were used for implementation assistance.

## Development Phases

1. Project setup, database models, and seed script.
2. Express API, validation, and inventory service implementation.
3. React/Vite foundation and reusable components.
4. Motobond Industries landing page and enquiry form.
5. Employee portal and stock operations.
6. Admin portal and reporting.
7. Integration, real-time synchronization, documentation, responsive QA, and business-rule verification.

## Prompts Used by Phase

1. **Project setup and database:** Build a MERN inventory foundation for Motobond Industries with Mongoose models, indexes, environment examples, and repeatable development seed data.
2. **Backend:** Implement modular Express APIs, validation, inventory operations, filtering, pagination, aggregation, and race-safe roll cutting.
3. **Frontend foundation:** Set up Vite, Tailwind, route layouts, API client, reusable UI components, and accessible loading/error/toast states.
4. **Landing page:** Create a professional responsive Motobond Industries B2B site with product/industry sections, contact enquiry form, and SEO metadata.
5. **Employee portal:** Connect inventory, receiving, cutting, roll details, and stock history to the backend.
6. **Admin portal:** Add dashboard analytics, low-stock alerts, product/vendor management, and vendor purchase history.
7. **Integration and verification:** Add Socket.IO synchronization and persistent notifications, split frontend calls into domain services, connect landing categories and vendor analytics to MongoDB, implement real-time enquiry management, add sorting and CSV export, improve responsive layouts, document the APIs, and verify inventory business rules.

- Project architecture and folder structure
- Mongoose schema design and indexes
- Atomic roll-cutting and stock operations
- Express route and controller generation
- React reusable component design
- Responsive landing page and portals
- Recharts dashboard visualizations
- README and deployment documentation
- Seed data and inventory test scenarios

## AI-Assisted Areas

- Initial source code generation
- Database relationship and index planning
- Inventory API structure
- Frontend page and component structure
- Responsive Tailwind styling
- SEO metadata and JSON-LD
- Test scenario implementation
- Socket.IO event boundaries and notification persistence
- React Query cache invalidation for live inventory and catalogue updates

## Manual Verification and Testing Performed

Performed:

- Ran the development seed command successfully: 200 products, 10 vendors, 700 rolls, and 899 transactions.
- Confirmed the seed guard rejects `NODE_ENV=production`.
- Started the API and confirmed `/api/health` returned a successful response.
- Queried the dashboard summary and confirmed the live database reported 200 active products and 35 low-stock products.
- Confirmed database-backed category and vendor summary endpoints returned live MongoDB aggregation results.
- Smoke-tested roll detail, vendor purchase, transaction search, and low-stock pagination against the running API.
- Requested the client root page and received HTTP 200.
- Ran the production client build successfully.
- Ran the MongoDB-backed test suite successfully, covering inventory race/rollback cases, enquiry validation and reference allocation, enquiry status/notes, event/notification persistence, spreadsheet-safe CSV, production auth fail-closed behavior, database-backed categories, sorting, and vendor summaries.
- Final validation: all 17 backend tests passed and the production client build completed successfully.

Latest real-time verification:

- In two browser pages, cut 35 m from 100 m rolls and confirmed the remaining lengths, available inventory totals, and CUT history updated without a manual refresh.
- Received 50 m of stock and confirmed the available roll/metre totals updated; damaged that roll and confirmed it was excluded from available inventory.
- Edited a product in the Admin Portal and confirmed its name and stock-status changes appeared in the Employee Portal without a refresh. Restored the test product's original name and minimum-stock threshold afterward.
- Edited a vendor in the Admin Portal and confirmed the updated name appeared in the Employee receiving form without refreshing; restored the vendor name afterward.
- Marked a notification as read and confirmed the unread count synchronized across portals.
- Submitted a contact enquiry and received HTTP 201; removed that temporary QA enquiry afterward.
- Requested full inventory and transaction CSV exports; the UI loaded all 200 inventory records and 904 transactions and displayed export completion feedback. The browser download event itself was not captured.
- Submitted a public enquiry through the landing page and received HTTP 201 with reference `MB-ENQ-2026-0001`; confirmed it appeared on the Admin Enquiries page without refreshing, including updated summary counts and notification badge.
- Opened enquiry details, verified product specifications and contact links, changed status to Under review, saved internal notes, and confirmed the second admin tab updated status and counts via Socket.IO. Closed the QA record with an internal note instead of deleting it.
- Tested enquiry search, status/date filters, oldest-first sorting, and the CSV export endpoint (HTTP 200, CSV content type and attachment filename). The browser download event itself was not exposed by the test harness.
- Submitted an empty public enquiry form and confirmed inline validation errors appeared without a POST request.
- Checked landing, employee history, and admin dashboard layouts at a 390 px viewport; no horizontal page overflow remained after constraining the dashboard chart legend and providing mobile low-stock cards.
- Confirmed the Admin Dashboard showed the updated low-stock count and inventory metrics, and both portals showed a connected real-time status.
- Added backend coverage that confirms a successful 35 m cut from a 100 m roll updates to 65 m, persists a notification, and emits inventory/transaction/dashboard events; an over-cut request emits no success events.
- Switched the in-memory MongoDB helper and backend tests to a one-member replica set.
- Reran the backend test suite (11/11 passing) and production client build after the real-time changes.

Remaining manual QA: tablet-specific visual review, vendor status changes, mark-all-read interaction, and direct inspection of downloaded CSV file contents. Enquiry admin routes fail closed in production until an authentication provider populates `req.user.role`; the existing project does not include that provider. Existing seeded development records may still include future-dated transactions until the development database is reseeded; future seed runs now cap generated movement timestamps at the run time. Automated builds and backend tests do not substitute for those UI checks.
