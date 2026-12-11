import "dotenv/config";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { habitsTable, checkinsTable, usersTable } from "../db/schema.js";

const iso = (day: number) => `2026-11-${String(day).padStart(2, "0")}`;
async function main() {
  const db = drizzle(process.env.DATABASE_URL!);

  // Start clean and reset the identity so habits get ids 1, 2, 3.
  await db.execute(sql`TRUNCATE ${checkinsTable}, ${habitsTable} RESTART IDENTITY CASCADE`);

  const [user] = await db
                  .insert(usersTable)
                  .values({email:"abhin@gmail.com", passwordHash:"$argon2id$v=19$m=65536,t=3,p=4$DBqRxbHmwTONwHqqEvVmZA$uuy8rUkw9pXMfRQdAdzrR7BB0hOtpXyPzuj3oPY5Zpw"})
                  .returning({id:usersTable.id})
  if (!user ) throw new Error("seed prerequisites missing")
  const [read, run, meditate] = await db
    .insert(habitsTable)
    .values([{ name: "Read 20 pages", userId:`${user?.id}` }, { name: "Run 5k",userId:`${user?.id}` }, { name: "Meditate",userId:`${user?.id}` }])
    .returning({ id: habitsTable.id });

  await db.insert(checkinsTable).values([
    ...[10, 11, 12, 13, 14, 16, 17].map((d) => ({ habitId: read!.id, checkedOn: iso(d),userId: user?.id })),
    ...[11, 13, 15, 17].map((d) => ({ habitId: run!.id, checkedOn: iso(d),userId:user?.id })),
  ]);

  // 21 placeholder habits (ids 4–24), inserted after the fixed ones so those keep ids 1–3.
  await db
    .insert(habitsTable)
    .values(Array.from({ length: 21 }, (_, i) => ({ name: `Habits ${i + 1}`,userId:user.id })));

  console.log("Seeded 24 habits (3 fixed + 21 placeholders) and 11 check-ins.");
  await db.$client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
