# Lab 06: API failure test

**Route the browser calls:** `/api/holidays` (my Next.js server)
**External API the server calls:** Nager.Date (`https://date.nager.at/api/v3/PublicHolidays/{year}/US`)

## Results

| Test | How I forced it (`HOLIDAY_API_URL=`) | Status code in DevTools | Message shown in the app |

| Working normally | _(no override)_ 
| API is down | `https://does-not-exist.example` 
| API is slow (5-second timeout) | `https://httpbin.org/delay/10`
| Unexpected response | `https://example.com` 

**Did the rest of the app still work during each failure?**
yes
## Why does the browser never call the external API directly?

The browser only calls my own route, `/api/holidays`. My Next.js server is what calls Nager.Date, and it sends back just the date and name. Doing it on the server:

1. **Keeps keys secret.** Nager.Date doesn't need a key, but many APIs do (like the GSA Per Diem API). A key in browser code can be read by anyone, while a key on the server stays hidden.
2. **Handles failures in one place.** The timeout, the down check, and the format check happen on the server, so the browser only gets a clean answer or a clear error.
3. **Sends only what's needed.** The server cuts the response down to date and name, so the browser downloads less.
4. **Avoids browser blocks (CORS).** Browsers can block calls to other websites, but servers aren't limited that way.
5. **Makes it easy to change.** I can switch to a different holiday API or add caching without changing any browser code.
