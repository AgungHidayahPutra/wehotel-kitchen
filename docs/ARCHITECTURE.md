# WE KITCHEN — System Architecture

## 1. Architecture Principles

- Modular application architecture.
- Separation of business logic.
- Configuration-driven infrastructure.
- Single application source code.
- Independent deployment environments.
- Secure server-side authorization.

## 2. Application Layers

### Presentation Layer

React 19, TypeScript, Inertia.js,
Tailwind CSS and Vite.

Frontend source files use TSX and TS.

TypeScript strict mode is enabled.

Shared application types are stored
in resources/js/types.

Reusable frontend hooks are stored
in resources/js/Hooks.

Frontend quality checks:

- npm run typecheck
- npm run build

Interfaces:

- Admin Dashboard
- Resto Mobile Workspace
- Kitchen Display System

### Application Layer

Laravel controllers, form requests,
policies and application services.

### Domain Services

- Order Service
- Order Session Service
- Order Number Service
- Printing Service
- Shift Service
- Fulfillment Service
- Reporting Service
- Audit Service

### Persistence Layer

MySQL database using Laravel Eloquent
and database transactions.

## 3. Order Submission Flow

1. Authenticate the user.
2. Validate the selected location.
3. Validate the order session.
4. Validate selected menu items.
5. Validate quantities.
6. Prevent duplicate submission.
7. Generate a unique CO number.
8. Save order and item snapshots.
9. Create destination print jobs.
10. Commit the database transaction.
11. Notify relevant preparation stations.
12. Return order confirmation.

Order persistence and print job creation
must be atomic.

Print workers must only process
committed database records.

## 4. Printing Architecture

The core order system must not depend
directly on physical printer connections.

Printing components:

- Receipt Builder
- Print Routing Service
- Print Queue
- Print Driver Manager
- Simulation Driver
- USB Driver
- LAN Driver
- Print Gateway

### Simulation Driver

Used for local development and tests.

Must not represent a physical print result.

### USB Driver

Routes jobs to an authorized Windows
Print Gateway.

The gateway uses the installed
Windows printer interface.

### LAN Driver

Routes jobs through an authorized gateway
to the configured network printer.

Raw ESC/POS TCP printing may use port 9100
when supported by the physical printer.

## 5. Production Printing Topology

Mobile phone
  -> HTTPS
  -> Cloud VPS
  -> Database and print queue

Windows Print Gateway
  -> Authenticated outbound HTTPS
  -> Cloud print queue

Windows Print Gateway
  -> USB printer in resto
  -> LAN printer in kitchen

No public inbound printer ports required.

The gateway must be authorized
for its assigned printer destinations.

Gateway credentials must be revocable.

Print jobs must have controlled claims,
attempt history and duplicate protection.

Uncertain print results require
operator verification before retry.

## 6. Planned Project Structure

app/
  Http/
    Controllers/
      Admin/
      Resto/
      Kitchen/
      Api/
    Middleware/
    Requests/
  Models/
  Policies/
  Services/
    Orders/
    Printing/
    Shifts/
    Fulfillments/
    Reports/
    Audit/

resources/
  js/
    Components/
    Layouts/
    Pages/
      Admin/
      Resto/
      Kitchen/
      Auth/
    Hooks/
  css/

database/
  migrations/
  seeders/
  factories/

print-gateway/
  drivers/
  services/
  config/
  installer/
  tests/

tests/
  Unit/
  Feature/
  Integration/

deploy/
  nginx/
  systemd/
  scripts/

docs/

Create directories when their
corresponding modules are implemented.

## 7. Environment Configuration

Development:

- Windows and Laragon
- Local MySQL
- Local application URL
- Isolated testing database
- Simulation and physical printer testing

Production:

- Ubuntu VPS
- Nginx and PHP-FPM
- Production MySQL
- HTTPS domain
- Persistent queue worker
- Authorized physical printers
- Automated backups

The application must not require
business logic changes when switching
between development and production.

## 8. Network Failure Handling

- Preserve unsent drafts.
- Never report an unsaved order as submitted.
- Preserve committed print jobs.
- Prevent duplicate CO submissions.
- Display gateway connection status.
- Record print delivery attempts.
- Support manual operational fallback.
- Reconcile manually processed orders
  before releasing stale print jobs.

## 9. Security Boundaries

- Browser users authenticate individually.
- Role restrictions are enforced by Laravel.
- Print agents use independent credentials.
- Database access is restricted.
- Printer destinations are allowlisted.
- Secrets are excluded from Git.
- Production debug mode is disabled.
- Cross-application cookies are isolated.

## 10. Deployment Strategy

- Version-controlled source code.
- Reproducible dependency installation.
- Environment configuration validation.
- Automated build.
- Database backup.
- Safe migrations.
- Service restart.
- Health checks.
- Application rollback procedure.

Database rollback and recovery require
separate compatibility and data checks.