import AuthGate from "./auth-gate";

// Server Component: renders the page shell. Sign-in and the tracker run in the browser
// (auth-gate.tsx), talking to Supabase with the publishable key only.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Expense Deadline Tracker</h1>
        <p className="text-sm text-zinc-500">
          See who to chase first, send a personal reminder, and keep track of follow-ups before
          expense reports auto-approve. Use initials or employee IDs only, never names. Your data
          is saved to your account, and only you can see it.
        </p>
      </header>
      <AuthGate />
      <footer className="border-t border-zinc-200 pt-4 text-sm text-zinc-500 dark:border-zinc-800">
        MIS 301 Project · v1.1
      </footer>
    </main>
  );
}
