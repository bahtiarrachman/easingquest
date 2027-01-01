# API Contracts — Kantor Virtual Sinematik

> Reference untuk integrasi backend (Next.js API routes + SQLite WAL)

---

## Base URL
```
Development:  http://localhost:3000/api
Production:   https://<domain>/api
```

---

## Authentication
- **Header**: `Authorization: Bearer <session_token>`
- **Session**: HttpOnly cookie `vn_session` (SameSite=Lax, Secure)
- **API Keys**: Disimpan terenkripsi (AES-256-GCM) di tabel `api_keys`

---

## Endpoints

### 1. Tugas (Task Management)
```
GET    /api/tugas                    # List tugas (filter: status, assignee, project_id)
POST   /api/tugas                    # Buat tugas baru
GET    /api/tugas/:id                # Detail tugas
PATCH  /api/tugas/:id                # Update tugas (status, progress, result)
POST   /api/tugas/:id/submit         # Submit hasil kerja
POST   /api/tugas/:id/revision       # Request revision
```

**Task Object**
```json
{
  "id": "uuid",
  "project_id": "uuid",
  "title": "string",
  "description": "string",
  "type": "script|character|storyboard|animation|design|copy|ux|dev|review",
  "assignee": "script|character|storyboard|animator|designer|copy|ux|dev|supervisor",
  "status": "pending|assigned|in_progress|review|revision|approved|archived",
  "priority": 1-5,
  "estimated_tokens": 1500,
  "actual_tokens_used": 0,
  "battery_id": "uuid|null",
  "result": {},
  "revision_notes": "string|null",
  "created_at": "ISO8601",
  "started_at": "ISO8601|null",
  "completed_at": "ISO8601|null"
}
```

---

### 2. AI Providers (Persona/Life Key Routing)
```
GET    /api/ai_providers             # List provider (OpenAI, Anthropic, Local, dll)
POST   /api/ai_providers             # Register provider
GET    /api/ai_providers/:id         # Detail provider
PATCH  /api/ai_providers/:id         # Update config
DELETE /api/ai_providers/:id         # Delete provider

POST   /api/ai_providers/:id/route   # Route request ke provider (persona)
```

**Provider Object**
```json
{
  "id": "uuid",
  "name": "string",
  "type": "openai|anthropic|ollama|custom",
  "base_url": "string",
  "model": "string",
  "api_key_encrypted": "string",
  "config": {
    "temperature": 0.7,
    "max_tokens": 4096,
    "system_prompt_template": "string"
  },
  "is_active": true,
  "created_at": "ISO8601"
}
```

**Route Request**
```json
{
  "staff_key": "script",
  "prompt": "string",
  "context": {
    "project": {},
    "previous_results": [],
    "battery_level": 0.85
  },
  "persona_override": {}
}
```

---

### 3. Staff Batteries (Battery Key / Token Budget)
```
GET    /api/vn_staff_batteries              # List batteries (filter: staff_key, state)
POST   /api/vn_staff_batteries              # Create new battery
GET    /api/vn_staff_batteries/:id          # Detail battery
PATCH  /api/vn_staff_batteries/:id          # Update (swap, retire, recharge)
POST   /api/vn_staff_batteries/:id/consume  # Consume tokens
POST   /api/vn_staff_batteries/:id/swap     # Swap installed battery
```

**Battery Object**
```json
{
  "id": "uuid",
  "staff_key": "script|character|storyboard|animator|designer|copy|ux|dev|supervisor",
  "provider_id": "uuid",           // AI provider untuk battery ini
  "api_key_encrypted": "string",   // Battery key (encrypted)
  "credit_limit_tokens": 50000,
  "credit_used_tokens": 12340,
  "state": "installed|spare|retired",
  "label": "string",               // User-friendly: "Primary", "Backup", "Old"
  "installed_at": "ISO8601|null",
  "retired_at": "ISO8601|null",
  "auto_retire_at_zero": true,
  "created_at": "ISO8601"
}
```

**Consume Tokens Request**
```json
{
  "tokens": 1500,
  "task_id": "uuid"
}
```

**Response**
```json
{
  "battery": { ... },
  "remaining_tokens": 37660,
  "depleted": false,
  "auto_retired": false
}
```

---

### 4. Office AI Usage (Token Accounting)
```
GET    /api/office_ai_usage                    # Aggregated usage
GET    /api/office_ai_usage/staff/:staff_key   # Per staff
GET    /api/office_ai_usage/project/:project_id # Per project
GET    /api/office_ai_usage/battery/:battery_id # Per battery
```

**Usage Record**
```json
{
  "id": "uuid",
  "battery_id": "uuid",
  "staff_key": "script",
  "task_id": "uuid|null",
  "project_id": "uuid|null",
  "tokens_input": 800,
  "tokens_output": 700,
  "total_tokens": 1500,
  "cost_usd": 0.0023,
  "provider": "openai",
  "model": "gpt-4o-mini",
  "created_at": "ISO8601"
}
```

---

### 5. Auth & Session
```
POST   /api/auth/login               # Email/password → session cookie
POST   /api/auth/logout              # Destroy session
GET    /api/auth/me                  # Current user + permissions
POST   /api/auth/register            # Admin only
```

---

### 6. Provider Routing (AI Agent Provider Routes)
```
GET    /api/ai_agent_provider_routes           # List routes
POST   /api/ai_agent_provider_routes           # Create route
GET    /api/ai_agent_provider_routes/:staff_key # Get route for staff
PATCH  /api/ai_agent_provider_routes/:staff_key # Update route
```

**Route Object**
```json
{
  "staff_key": "script",
  "provider_id": "uuid",
  "persona_config": {
    "name": "Raka",
    "role": "Script Writer",
    "tone": "professional, creative, detail-oriented",
    "system_prompt": "Kamu adalah Raka, senior script writer...",
    "examples": []
  },
  "fallback_provider_id": "uuid|null",
  "is_active": true
}
```

---

## Token Budget & Reservation System

### Tables (SQLite)
```sql
-- Token budgets per project/period
CREATE TABLE token_budgets (
  id TEXT PRIMARY KEY,
  project_id TEXT,
  period_start TEXT,  -- ISO8601
  period_end TEXT,
  limit_tokens INTEGER,
  used_tokens INTEGER DEFAULT 0,
  reserved_tokens INTEGER DEFAULT 0
);

-- Reservations (pending work)
CREATE TABLE token_reservations (
  id TEXT PRIMARY KEY,
  budget_id TEXT,
  battery_id TEXT,
  task_id TEXT,
  tokens INTEGER,
  status TEXT,  -- pending|confirmed|released|expired
  expires_at TEXT
);
```

### Flow
1. **Task assigned** → Create `token_reservation` (pending, expires 24h)
2. **Battery confirm dialog** → User picks battery → `reservation.confirmed`
3. **Work starts** → `reservation.confirmed`, `battery.credit_used_tokens += tokens`
4. **Work completes** → `reservation.confirmed`, `budget.used_tokens += tokens`
5. **Work cancelled** → `reservation.released`, rollback battery usage

---

## Error Responses
```json
{
  "error": "string",
  "code": "INSUFFICIENT_BATTERY|BATTERY_DEPLETED|PROVIDER_UNAVAILABLE|TOKEN_BUDGET_EXCEEDED|UNAUTHORIZED",
  "details": {}
}
```

---

## WebSocket (Real-time Updates)
```
WS /api/ws?token=<session_token>

Events:
- task:updated       { task_id, status, progress }
- battery:consumed   { battery_id, tokens, remaining }
- battery:depleted   { battery_id, staff_key, persona_message }
- project:completed  { project_id, results }
- notification       { type, title, message, staff_key }
```