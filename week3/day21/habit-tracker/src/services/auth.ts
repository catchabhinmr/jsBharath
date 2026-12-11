import argon2 from "argon2";
import { drizzle } from "drizzle-orm/node-postgres";
import { usersTable } from "../db/schema.js";
import type {  User } from "../routes/auth.js";
import { and, asc, count, desc, eq, ilike } from "drizzle-orm";
import { AppError } from "../errors.js";

import { config } from "../config.js";
const db = drizzle(config.DATABASE_URL);

export async function registerUser(userInfo: User){
    const userEmail = userInfo.email;
    const password = userInfo.password
    const passwordHash = await argon2.hash(password);
    const [user] = await db
                    .insert(usersTable)
                    .values({email:userEmail, passwordHash:passwordHash})
                    .onConflictDoNothing({target:usersTable.email})
                    .returning({id:usersTable.id, email: usersTable.email, createdAt: usersTable.createdAt})
    if(!user){
        throw new AppError(409,"EMAIL_TAKEN","An account with this email already exists");
    }
    return user;
}
export async function login(userInfo: User){
    const userEmail = userInfo.email;
    const password = userInfo.password
    const [user] = await db
                            .select({id:usersTable.id, email:usersTable.email,password: usersTable.passwordHash})
                            .from(usersTable)
                            .where(eq(usersTable.email,userEmail))
                            .limit(1);
    if(!user || !(await argon2.verify(user.password, password))){
        throw new AppError(401,"INVALID_EMAIL_PASSWORD",`Invalid email or password with email Id: ${userEmail}`);
    }
    return {id:user.id,email:user.email};
}
