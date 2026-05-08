# IntelRadar

IntelRadar is a modular AI sales intelligence system. It can run standalone
modules for Instagram and website analysis, or run as a goal-driven agent that
plans, acts, evaluates leads, generates pitches, stores memory, and exports
results.

## Setup

```bash
pip install -r requirements.txt
playwright install chromium
```

Optional for AI-backed analysis:

```bash
set OPENAI_API_KEY=your_api_key_here
```

Without `OPENAI_API_KEY`, IntelRadar still runs with deterministic fallback
logic.

If `python` is not available on PATH, activate your virtual environment first:

```bash
venv\Scripts\activate
```

## Project Structure

```text
intelradar/
|-- core/
|   |-- agent.py
|   |-- planner.py
|   |-- memory.py
|   |-- evaluator.py
|   `-- tool_registry.py
|-- inputs/
|   |-- instagram/
|   |   `-- profiles.txt
|   `-- websites/
|       `-- sites.txt
|-- modules/
|   |-- instagram/
|   |-- website/
|   |-- leadfinder/
|   `-- pitch/
|-- memory/
`-- outputs/
```

## AI Agent Mode

Run IntelRadar as a goal-driven sales intelligence agent:

```bash
python cli.py agent --goal "Find 50 sales leads for Growezy"
```

The agent follows this loop:

```text
PLAN -> ACT -> ANALYZE -> REFLECT -> REPEAT
```

It accepts a high-level goal, plans the required work, chooses tools from the
tool registry, generates candidate leads, evaluates quality, rejects weak leads,
generates pitches, updates memory, and exports accepted leads.

Lead targets are discovery-backed rather than invented company names. The agent
generates real platform URLs and queries such as Instagram hashtag pages,
LinkedIn search URLs, Meetup searches, Eventbrite searches, and Google discovery
queries. SQLite memory prevents already accepted or rejected leads from being
returned again for the same goal, so repeated runs can produce fresh targets.

### Agent Commands

Find sales leads for a company:

```bash
python cli.py agent --goal "Find 50 sales leads for Growezy"
```

Find leads from a website URL:

```bash
python cli.py agent --goal "Find 50 leads for https://growezy.club"
```

Find startup communities hosting events:

```bash
python cli.py agent --goal "Find startup communities hosting events"
```

Find creators running workshops:

```bash
python cli.py agent --goal "Find creators running workshops"
```

Find more leads with more iterations:

```bash
python cli.py agent --goal "Find 100 event organizers for Growezy" --max-iterations 5
```

Use a stricter quality threshold:

```bash
python cli.py agent --goal "Find 50 Instagram communities that host paid workshops" --quality-threshold 75
```

Choose a custom output path:

```bash
python cli.py agent --goal "Find 50 leads for Growezy" --output outputs/growezy_agent_leads.csv
```

Choose a custom memory database:

```bash
python cli.py agent --goal "Find 50 leads for Growezy" --memory memory/growezy.db
```

Combine options:

```bash
python cli.py agent --goal "Find 100 creator workshop leads for Growezy" --output outputs/creator_workshop_leads.csv --max-iterations 5 --quality-threshold 70
```

### Agent Outputs

Default outputs:

- `outputs/agent_leads.csv`
- `outputs/agent_leads.json`
- `memory/intelradar.db`

CSV fields:

- `target_name`
- `target_type`
- `platform`
- `target_persona`
- `relevance_reason`
- `pain_point`
- `pitch_angle`
- `outreach_hook`
- `source_url`
- `discovery_query`
- `validation_status`
- `relevance_score`
- `sales_fit_score`
- `conversion_likelihood`
- `quality_score`
- `evaluation_reason`

The JSON output also includes `statistics`:

- accepted and rejected counts
- total evaluated candidates
- export rate
- quality rejected count
- qualified candidates not exported yet
- average quality, relevance, sales fit, and conversion scores
- platform breakdown
- target type breakdown
- persona breakdown
- validation status breakdown

## Instagram Intelligence

Analyze public Instagram profiles for workshops, webinars, recurring event
activity, monetization signals, collaboration signals, audience-building
behavior, pain points, sales fit, and outreach angles.

### Instagram Input

Edit:

```text
inputs/instagram/profiles.txt
```

Example:

```text
https://www.instagram.com/example/
@another_profile
```

### Instagram Commands

Run with default input:

```bash
python cli.py instagram
```

Run with explicit input and output:

```bash
python cli.py instagram --input inputs/instagram/profiles.txt --output outputs/events.json
```

Run with more post captions:

```bash
python cli.py instagram --max-posts 20
```

Debug browser collection in headed mode:

```bash
python cli.py instagram --headed
```

### Instagram Outputs

Default outputs:

- `outputs/events.json`
- `outputs/events.csv`

Primary fields:

- `handle`
- `page_type`
- `audience_type`
- `event_activity_level`
- `sales_fit_score`
- `possible_pain_points`
- `best_pitch_angle`
- `recommended_service`
- `personalized_outreach_hook`
- `summary`

### Instagram Features

- Detects recurring event activity.
- Detects workshops, webinars, classes, retreats, and meetups.
- Detects monetization signals such as tickets, paid workshops, memberships, courses, and sponsorships.
- Detects collaboration and sponsorship signals.
- Detects CTA patterns such as `register`, `join us`, `tickets`, `RSVP`, `DM to join`, and `link in bio`.
- Infers pain points such as manual registrations, attendee coordination, payment collection, onboarding friction, and engagement dropoff.
- Scores sales fit from `0` to `100`.
- Generates a recommended service and outreach hook.

## Website Sales Lead Discovery

Analyze company websites and generate at least 50 unique, actionable sales
targets with personas, platforms, pain points, pitch angles, outreach hooks,
hashtags, discovery paths, and platform-specific search queries.

### Website Input

Edit:

```text
inputs/websites/sites.txt
```

Example:

```text
https://example.com
growezy.com
```

### Website Commands

Run with default input:

```bash
python cli.py website
```

Run with explicit input and output:

```bash
python cli.py website --input inputs/websites/sites.txt --output outputs/leads.csv
```

Fetch more key pages per website:

```bash
python cli.py website --max-pages 8
```

Write JSON as the primary output:

```bash
python cli.py website --output outputs/leads.json
```

### Website Outputs

Default outputs:

- `outputs/leads.csv`
- `outputs/leads.json`

CSV fields:

- `target_name`
- `target_type`
- `platform`
- `target_persona`
- `relevance_reason`
- `pain_point`
- `pitch_angle`
- `outreach_hook`

### Website Features

- Understands product, industry, business model, use cases, pain points, and monetization.
- Expands ICP into target industries, communities, business types, and personas.
- Generates real discovery paths across Instagram communities, LinkedIn groups, startup ecosystems, creator communities, event organizers, agencies, and educational communities.
- Generates search keywords, hashtags, and platform-specific discovery queries.
- Generates at least 50 unique target leads per website.
- Produces target-level outreach hooks and pitch angles.

## Core Agent Features

- Accepts high-level goals.
- Plans tasks autonomously.
- Dynamically routes work through registered tools.
- Uses a tool registry for:
  - Instagram Intelligence
  - Website Sales Lead Discovery
  - Lead Finder
  - Pitch Generator
  - Evaluator
  - Exporter
- Runs iterative agent workflow:
  - Plan
  - Act
  - Analyze
  - Reflect
  - Repeat
- Stores memory in SQLite:
  - accepted leads
  - rejected leads
  - successful search patterns
  - generated pitches
  - run history
- Evaluates lead quality:
  - relevance
  - sales fit
  - likelihood of conversion
- Rejects weak leads automatically.
- Generates pitch angles, outreach hooks, and outreach messages.
- Generates source URLs and discovery queries instead of unverifiable fake leads.
- Produces statistics for quality, platform mix, target type mix, and acceptance rate.
- Exports CSV and JSON files for sales teams.

## Module Reference

Agent core:

- `core/agent.py` orchestrates planning, tool calls, iteration management, memory updates, and exports.
- `core/planner.py` converts a high-level goal into module choices and search strategy.
- `core/memory.py` stores leads, rejected leads, search patterns, pitches, and run history in SQLite.
- `core/evaluator.py` scores relevance, sales fit, and likelihood of conversion.
- `core/tool_registry.py` exposes callable tools for modules and exporters.

Modules:

- `modules/instagram/collector.py` fetches public Instagram profile metadata and captions when accessible.
- `modules/instagram/analyzer.py` extracts behavioral signals, pain points, sales fit, and pitch intelligence.
- `modules/instagram/exporter.py` writes Instagram JSON and CSV.
- `modules/website/collector.py` fetches homepage and likely sales/product pages.
- `modules/website/analyzer.py` extracts product, industry, ICP, search strategy, hashtags, and platform queries.
- `modules/website/lead_generator.py` generates 50+ realistic sales targets.
- `modules/website/exporter.py` writes target-level CSV and JSON.
- `modules/leadfinder/` expands goals and website analysis into candidate leads.
- `modules/pitch/` generates outreach hooks and pain-point-based messages.

## Practical Workflow

1. Add a company site to `inputs/websites/sites.txt`.
2. Run:

```bash
python cli.py agent --goal "Find 50 sales leads for Growezy"
```

3. Review:

```text
outputs/agent_leads.csv
```

4. Re-run with a stricter threshold if needed:

```bash
python cli.py agent --goal "Find 50 sales leads for Growezy" --quality-threshold 75
```

5. Use `memory/intelradar.db` to retain accepted leads, rejected leads, search patterns, pitches, and run history across runs.
