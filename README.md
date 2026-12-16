# ESSL website

Website for European Security Services (London) Limited, built with TanStack Start, React and Tailwind CSS.

## Development

```bash
bun install
bun dev        # http://localhost:8080
bun run build  # production build (Vercel target)
```

## Structure

- `src/routes/` – pages (home, about, services, people, impact, coverage, news, contact, privacy)
- `src/components/` – shared layout and page parts
- `src/lib/site-data.ts` – company details, services, news and other page content
- `public/images/` – local images
