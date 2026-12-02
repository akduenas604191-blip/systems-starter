This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Holiday info (`/api/holidays`)

The tracker shows upcoming US holidays from the free [Nager.Date](https://date.nager.at) API, and
warns when an open item's deadline or auto-approval date falls on or up to 3 days after one. The
browser calls our own route, `src/app/api/holidays/route.ts`, which calls Nager.Date and caches a
successful answer for a day. Failures are not cached.

| Problem | Route answers | Message shown |
| --- | --- | --- |
| API down (network error or 5xx) | 502 | Holiday info is unavailable right now. |
| API slower than 5 seconds | 504 | Holiday info took too long to load. |
| Not JSON, not an array, or missing date/name | 502 | Holiday info came back in an unexpected format. |

`HOLIDAY_API_URL` (optional, in `.env.local`) replaces the default base URL
`https://date.nager.at/api/v3`, so you can test the failures. Restart `npm run dev` after changing it.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
