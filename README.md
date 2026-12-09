# SKILLPROOF MVP Starter

A zero-cost-first prototype for a skills-based hiring platform.

## What's included
- Responsive English landing page (static HTML/CSS)
- Candidate/employer positioning and demo profile
- First communication assessment rubric
- Cloudflare Worker API starter
- D1 schema for candidates, skills, challenges, submissions, and assessments

## Run the static website locally
Requires Node.js and npm.

```bash
npm install
npx wrangler pages dev public
```

Open the local URL printed by Wrangler.

## Run the Worker locally
1. Create a D1 database named `skillproof-db` in Cloudflare.
2. Replace `REPLACE_WITH_YOUR_D1_DATABASE_ID` in `wrangler.toml`.
3. Apply the schema:

```bash
npx wrangler d1 execute skillproof-db --local --file=./schema.sql
```

4. Start the Worker:

```bash
npm run dev:worker
```

## Deploy the static prototype
```bash
npx wrangler pages deploy public
```

Create a Pages project when prompted, or connect the GitHub repository in Cloudflare Dashboard.

## Deploy the Worker API
After configuring the D1 database ID and applying the schema remotely:

```bash
npx wrangler d1 execute skillproof-db --remote --file=./schema.sql
npm run deploy:worker
```

## Important security boundary
This is a prototype, not a production recruitment system.

- Authentication is not implemented.
- Candidate write routes are intentionally disabled.
- Do not add real candidate data until authentication, authorization, consent, deletion, rate limits, validation, and privacy controls are implemented.
- Assessment results are not job-performance guarantees.
- Do not use automated scores as sole hiring decisions.
- The demo profile is fictional.

## Suggested next development steps
1. Add production authentication.
2. Add role-based access control for candidates and employers.
3. Add candidate-controlled visibility and consent records.
4. Add reviewer accounts and audit history.
5. Add pagination, abuse prevention, and security tests.
6. Conduct privacy and legal review for target markets.
