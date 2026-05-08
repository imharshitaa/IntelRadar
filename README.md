# IntelRadar

## Instagram Intelligence

Analyze public Instagram profiles for workshops, webinars, events, and creator
activity.

### Setup

```bash
pip install -r requirements.txt
playwright install chromium
```

Set `OPENAI_API_KEY` for AI extraction. Without it, the module still runs with a
deterministic keyword-based fallback.

### Input

Create or edit `inputs/instagram/profiles.txt`:

```text
https://www.instagram.com/example/
@another_profile
```

### Run

```bash
python cli.py instagram --input inputs/instagram/profiles.txt --output outputs/events.json
```

Because `inputs/instagram/profiles.txt` is the default, this also works:

```bash
python cli.py instagram
```

This writes:

- `outputs/events.json`
- `outputs/events.csv`

### Module Structure

- `modules/instagram/collector.py` fetches public profile metadata and recent captions when accessible.
- `modules/instagram/analyzer.py` extracts events, filters noisy promotions, scores confidence, and classifies the profile.
- `modules/instagram/exporter.py` writes JSON and CSV output.

## Website Sales Lead Discovery

Analyze company websites and generate sales lead segments, target personas,
platforms, search keywords, use cases, pain points, and short outreach pitches.

### Input

Create or edit `inputs/websites/sites.txt`:

```text
https://example.com
growezy.com
```

### Run

```bash
python cli.py website --input inputs/websites/sites.txt --output outputs/leads.csv
```

Because `inputs/websites/sites.txt` is the default, this also works:

```bash
python cli.py website
```

This writes:

- `outputs/leads.csv`
- `outputs/leads.json`

### Module Structure

- `modules/website/collector.py` fetches the homepage and likely sales/product pages.
- `modules/website/analyzer.py` identifies industry, product category, ICP, roles, company types, use cases, and pain points.
- `modules/website/lead_generator.py` creates lead segments, platforms, search keywords, hooks, value propositions, and outreach messages.
- `modules/website/exporter.py` writes sales-team-ready CSV and structured JSON.
