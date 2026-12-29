import { createFileRoute } from "@tanstack/react-router";
import { checkDatabaseConnection } from "@/lib/server/db.functions";

export const Route = createFileRoute("/database-test")({
  loader: async () => {
    try {
      return await checkDatabaseConnection();
    } catch {
      return { connected: false as const, database: null };
    }
  },
  component: DatabaseTestPage,
});

function DatabaseTestPage() {
  const result = Route.useLoaderData();

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl font-semibold">Office Inventory — Database Check</h1>
      {result.connected ? (
        <section className="rounded-lg border border-green-600/40 bg-green-50 p-5 text-green-950">
          <h2 className="font-semibold">MySQL connection successful</h2>
          <p className="mt-2 text-sm">Connected database: {result.database}</p>
        </section>
      ) : (
        <section className="rounded-lg border border-red-600/40 bg-red-50 p-5 text-red-950">
          <h2 className="font-semibold">MySQL connection not established</h2>
          <p className="mt-2 text-sm">
            Check that XAMPP MySQL is running and that your .env.local values match the
            database user and password. Restart the development server after editing .env.local.
          </p>
        </section>
      )}
      <p className="text-sm text-muted-foreground">
        This diagnostic page is available only in development mode and does not display database
        credentials.
      </p>
    </main>
  );
}
