import { AppError } from "../errors.js";
import type { CheckIn, ListQuery, NewHabit, UpdateHabit } from "../routes/habits.js";
import { checkinsTable, habitsTable, type Habit, type InsertHabit,  type NewCheckin } from "../db/schema.js";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, asc, count, desc, eq, ilike } from "drizzle-orm";
import { config } from "../config.js";

const db = drizzle(config.DATABASE_URL);
// const comparators = {
//     name: (a:Habit,b:Habit)=> a.name.localeCompare(b.name),
//     createdAt: (a:Habit,b:Habit)=> a.createdAt.localeCompare(b.createdAt)
// }
let nextId = 1;
const sortColumns= {
    name: habitsTable.name,
    createdAt: habitsTable.createdAt
}
export async function getHabitsLimit(userId:string, listQueryParams: ListQuery){
    const limit = listQueryParams.limit;
    const offset = listQueryParams.offset;
    const queryString = listQueryParams.q;
    const order = listQueryParams.order;
    const sortCriteria = listQueryParams.sort;
    const where = and(eq(habitsTable.userId,userId),(queryString?ilike(habitsTable.name,`%${queryString}%`):undefined));
    const sortColumn = sortColumns[sortCriteria];
    const dir = order === "asc" ? asc : desc;
    const orderBy = dir(sortColumn);
    const tieBreaker = dir(habitsTable.id);
    const items = await  db.select().from(habitsTable)
            .where(where)
            .orderBy(orderBy,tieBreaker)
            .limit(limit)
            .offset(offset);
    
    const [totalRow] = await db.select({total:count()}).from(habitsTable).where(where);
    return {data: items, meta: {total:totalRow?.total ?? 0,limit:limit,offset:offset}};
}
export async function getHabit(id: number,userId:string): Promise<Habit>{
    const where = and(eq(habitsTable.id,id),eq(habitsTable.userId,userId));
    const [habit] = await db.select().from(habitsTable).where(where).limit(1);
    if(!habit){
        throw new AppError(404,"HABIT_NOT_FOUND",`Not found habit with id:${id}`);
    }
    return habit;
}
export async function getCheckin(habitId: number,userId: string){
    const where = and(eq(checkinsTable.userId,userId),eq(checkinsTable.habitId,habitId)) 
    const checkins = await db.select({checkin: checkinsTable.checkedOn}).from(checkinsTable).where(where).orderBy(asc(checkinsTable.checkedOn));
    if(!checkins){
        throw new AppError(404,"CHECKIN_NOT_FOUND",`Not found habit with id:${habitId} for user`);
    }
    return checkins.map((r)=>r.checkin);
}
export async function getStreak(habitId: number,userId: string) {
    // if(!habits.has(habitId)){
    //     throw new AppError(404,"HABIT_NOT_FOUND",`Not found habit with id:${habitId}`);
    // }
    // const dates = checkins.get(habitId);
    // if(!dates){
    //     return {streak:0,longest:0};
    // }
    // const streak  = calculateStreak(dates);
    // const maxStreak  = calculateMaxStreak(dates);
    // return {current: streak,longest:maxStreak};
    const where = and(eq(checkinsTable.userId,userId),eq(checkinsTable.habitId,habitId)) 
    const checkins = await db.select({checkin: checkinsTable.checkedOn}).from(checkinsTable).where(where).orderBy(asc(checkinsTable.checkedOn));
    if(!checkins){
        throw new AppError(404,"HABIT_NOT_FOUND",`Not found habit with id:${habitId} for the user`);
    }
    const dates = checkins.reduce((res,c)=>res.add(c.checkin),new Set<string>());
    const maxStreak = calculateMaxStreak(dates);
    const streak = calculateStreak(dates);
    return {current:streak,longest:maxStreak};
}
export async function createHabit(data: NewHabit,userId: string){
    const currentDate = new Date();
    const habit: InsertHabit= {createdAt:currentDate,userId:userId,...data};
    const [items] = await db.insert(habitsTable).values(habit).returning({id:habitsTable.id,name:habitsTable.name,createdAt:habitsTable.createdAt});
    return items;
}
export async function patchHabit(habitId:number, changes: UpdateHabit,userId:string) {
    const where = and(eq(habitsTable.id,habitId),eq(habitsTable.userId,userId));
    const [current] = await db.select().from(habitsTable).where(where);
    if(!current){
        throw new AppError(404,"HABIT_NOT_FOUND",`Not found habit with id:${habitId} for the user`);
    } 
    const [updated] =  await db.update(habitsTable).set(changes).where(and(eq(habitsTable.id,habitId),eq(habitsTable.userId,userId))).returning();
    return updated;

}
export async function addCheckin(habitId:number,checkIn: CheckIn,userId:string){
    const [habit] = await db.select().from(habitsTable).where(and(eq(habitsTable.id,habitId),eq(habitsTable.userId,userId)));

    if(!habit){
        throw new AppError(404,"HABIT_NOT_FOUND",`Not found habit with id:${habitId} for the user`);
    }
    const today = new Date().toLocaleDateString("en-Ca");
    if(!checkIn.date){
        checkIn.date = today; 
    }
    const checkInInsert: NewCheckin = {habitId:habitId, checkedOn:checkIn.date,userId:userId};
    const [row] = await db.insert(checkinsTable).values(checkInInsert).returning().onConflictDoNothing();
    if(!row){
        throw new AppError(409,"CHECKIN_ALREADY_EXISTS",`Checkin for the current date already exists for habitsId:${habitId}`);
    }
    return row;
}
export async function deleteHabit(habitId:number,userId:string){
    const where = and(eq(habitsTable.id,habitId),eq(habitsTable.userId,userId));
    const deletedHabit = await db.delete(habitsTable).where(where).returning();
    if(!deleteHabit){
        throw new AppError(404,"HABIT_NOT_FOUND",`Not found habit with id:${habitId}`);
    }
    return {ok:true};

}
export async function deleteCheckin(habitId:number,date:string,userId:string){
    const where = and(eq(habitsTable.id,habitId),eq(habitsTable.userId,userId));
    const [habit] = await db.select().from(habitsTable).where(where);
    if(!habit){
        throw new AppError(404,"HABIT_NOT_FOUND",`Not found habit with id:${habitId}`);
    }
    const res = await db.delete(checkinsTable).where(and(eq(checkinsTable.habitId,habitId),eq(checkinsTable.checkedOn,date))).returning();
    if(!res){
        throw new AppError(404,"CHECKIN_NOT_FOUND",`Checkin Not Found with date:${date}`);
    }
    return {ok:true};

}
function calculateStreak(dates: Set<string>):number {
    let streak = 0;
    const today = new Date().toLocaleDateString();
    let day = dates.has(today)?today:addDays(today,-1); 
    while(dates.has(day)){
        streak++;
        day = addDays(day,-1);
    }
    return streak;
}
function calculateMaxStreak(dates: Set<string>):number{
    const sorted = [...dates].sort();
    let run = 1;
    let maxStreak = 1;
    if(sorted.length ===0){
        return 0;
    }
    for(let i=1;i<sorted.length;i++){
        if(sorted[i] == addDays(sorted[i-1]!,1)){
            run++;
        }
        else{
            run =1;
        }
        maxStreak = Math.max(maxStreak,run);
    }
    return maxStreak;
}

function addDays(today: string, delta: number): string {
    const day = new Date(`${today}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate()+delta);
    return day.toISOString().slice(0,10);
}

