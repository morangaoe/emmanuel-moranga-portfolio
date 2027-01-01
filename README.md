# Emmanuel Moranga — Portfolio

A glossy black portfolio with one published study and four working prototypes, built with **React**, **Vite**, and **Tailwind CSS**.

## Prototypes
The study page uses published figures. The other labs use synthetic data. Each lab keeps its logic in a plain `engine.js`, separate from the interface.

| Route | What it does |
|---|---|
| `#/lab/disputes` | Results, fairness audit and model card from the credit dispute paper |
| `#/lab/pricing` | Price optimizer with weighted samples and guardrails (`sim.js`), plus pricing rules and shadow mode (`engine.js`) |
| `#/lab/support` | SOP-driven bot, rule overrides with before/after replay, audit log, ledger outage, Markdown and JSON export |
| `#/lab/inventory` | Stock cover, ageing, and three-way reconciliation with an audit trail |
| `#/lab/judgment` | Rejected automations with kill metrics, and a labeling rubric scored with kappa |

The **Decision brief** button swaps each lab for Problem, Constraint, Trade-off and Verification.

`npm test` checks the engines and `npm run typecheck` checks the support lab's TypeScript. After changing pricing or inventory data, run `npm run artifacts`
to regenerate the model card and SQL file.

## Theme
Light by default, with a dark mode switch in the header. Every colour is a variable in `src/index.css`.
In Tailwind classes, `white` means text colour and `black` means page colour, so both flip with the theme.

## Transitions page
`public/motion.html` is one self-contained file with ten interface transitions. It is served at `/motion.html`.

## Blog
Write and publish at `/admin`. Sign in with a fine-grained GitHub token limited to this repository, with Contents set to read and write. The token stays in the browser.

Each article is one file in `content/posts`, and its images are in `public/blog/media`. Publishing makes one commit, and Cloudflare rebuilds the site. Drafts stay in the browser because this repository is public. The build writes one static page per article to `/blog/<name>/` and the sitemap.

## Features
- Single centered Earth-at-night hero image, framed in light mode and faded into black in dark mode.
- Hairline-divided portfolio explorer with `All`, `Pricing`, `Data`, and `Support` filters.
- Zero extra images — pure typography and negative space.
- Slide-over project detail drawer with keyboard navigation (`Esc`, `←`, `→`).
- One-click email copy-to-clipboard in the footer.

## Getting Started

```bash
npm install
npm run dev
```

To build for production:

```bash
npm run build
```

## Customization
- Email, LinkedIn and GitHub are in `src/data/contact.js`.
- Edit lab titles and decision briefs in `src/data/labs.js`.
- Edit project titles, tools, and deliverables in `src/data/projects.js`.
