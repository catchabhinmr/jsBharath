// src/db/schema.ts
import { sql } from "drizzle-orm";
import { pgTable, integer, text, timestamp, uuid, date, check, index, unique } from "drizzle-orm/pg-core";

export const habitsTable = pgTable("habits", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull(),
  description: text(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  userId: uuid("user_id").notNull().references(()=>usersTable.id,{onDelete:"cascade"}) 
},(t)=>[
  check("habits_name_length", sql`char_length(${t.name}) between 1 and 100`),
  check("habits_description_length", sql`char_length(${t.description}) <200`),
  index("habits_created_at_idx").on(t.createdAt)
]);
export const checkinsTable = pgTable("checkins",{
    id: uuid("id").primaryKey().defaultRandom(),
    habitId: integer().notNull().references(()=>habitsTable.id, {onDelete:"cascade"}),
    checkedOn: date("checked_on").notNull(),
    userId: uuid("user_id").notNull().references(()=>usersTable.id,{onDelete:"cascade"}) 
},(t)=>[
  unique("checkins_habit_day_unique").on(t.habitId, t.checkedOn)
]);
export const usersTable = pgTable("users",{
    id:uuid("id").primaryKey().defaultRandom(),
    email:text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow()
});

export type Habit = typeof habitsTable.$inferSelect;   // the row type, for free
export type Checkin = typeof checkinsTable.$inferSelect;
export type InsertHabit = typeof habitsTable.$inferInsert;
export type NewCheckin= typeof checkinsTable.$inferInsert;
export type NewUser = typeof usersTable.$inferInsert;