import type {FastifyInstance} from "fastify";
import {date, string, z} from "zod";
import { AppError } from "../errors.js";
import { addCheckin, createHabit, deleteCheckin, deleteHabit, getCheckin, getHabit, getHabitsLimit, getStreak, patchHabit } from "../services/habits.js";
import { parseArgs } from "node:util";
import { userInfo } from "node:os";

export const HabitSchema = z.object({
    id: z.number(),
    name: z.string().min(1).max(100),
    description: z.string().max(500).optional(),
    createdAt: z.string()
});
const NewHabitSchema = HabitSchema.omit({id:true, createdAt:true});

const UpdateHabitSchema = NewHabitSchema
    .partial()
    .strict()
    .refine((obj)=> Object.keys(obj).length>0,{
        message:"At least one field must be provided",
    });

const idSchema= z.object({
    id: z.coerce.number().positive().min(1)
});

const checkInSchema = z.object({
    date: z.iso.date().optional()
});
const dateSchema= z.object({
    date: z.iso.date()
})

const ListQuerySchema = z.object({
    q: z.string().optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
    sort: z.enum(["name","createdAt"]).default("createdAt"),
    order: z.enum(["asc","desc"]).default("asc")
});

export type CheckIn= z.infer<typeof checkInSchema>; 
export type NewHabit= z.infer<typeof NewHabitSchema>;
export type UpdateHabit = z.infer<typeof UpdateHabitSchema>;
export type ListQuery = z.infer<typeof ListQuerySchema>;
export async function habitRoutes(app: FastifyInstance){
    // app.get("/habits",async (req,reply)=>{
    //     const queryParams= req.params;
        
    //     const allHabits = getAllHabits();
    //     return reply.status(200).send(allHabits);
    // });
    app.get("/",async (req,reply)=>{
        const userId = req.user.sub;
        const queryParams= req.query;
        const parseParams: ListQuery= ListQuerySchema.parse(queryParams);

        const allHabits = await getHabitsLimit(userId,parseParams);
        return reply.status(200).send(allHabits);
    });
    app.get<{Params:{id:string}}>("/:id",async (req,reply)=>{
        const userId = req.user.sub;
        const parsed = idSchema.parse(req.params);
        const habitId = parsed.id;
        const habit = await getHabit(habitId,userId);
        return reply.status(200).send(habit);
    });
    app.get<{Params:{id:string}}>("/:id/checkins",async (req,reply)=>{
        const userId = req.user.sub;
        const parsed = idSchema.parse(req.params);
        const habitId = parsed.id;
        const checkin = await getCheckin(habitId,userId);
        return reply.status(200).send(checkin);

    });
    app.get<{Params:{id:string}}>("/:id/streak",async (req,reply)=>{
        const userId = req.user.sub;
        const parsed = idSchema.parse(req.params);
        const habitId = parsed.id;
        const streak = await getStreak(habitId,userId);
        return reply.status(200).send(streak);
    });
    app.post("/",async (req,reply)=>{
        const userId = req.user.sub;
        const parsed = NewHabitSchema.parse(req.body);
        const newHabit: NewHabit= parsed;
        const habit = await createHabit(newHabit,userId);
        return reply.status(201).send(habit);
    });
    app.patch<{Params:{id:string}}>("/:id",async (req,reply)=>{
        const userId = req.user.sub;
        const parseId = idSchema.parse(req.params);
        const data = req.body;
        const habit: UpdateHabit = UpdateHabitSchema.parse(data);
        const habitId = parseId.id;
        const updated = await patchHabit(habitId,habit,userId);
        return reply.status(200).send(updated);
    });
    app.post<{Params:{id:string}}>("/:id/checkins",async (req,reply)=>{
        const userId = req.user.sub;
        const parseId = idSchema.parse(req.params);
        const habitId = parseId.id;
        const checkIn: CheckIn= checkInSchema.parse(req.body ?? {});
        const result = await addCheckin(habitId,checkIn,userId);
        return reply.status(201).send(result);

    });
    app.delete<{Params:{id:string}}>("/:id",async (req,reply)=>{
        const userId = req.user.sub;
        const parseId = idSchema.parse(req.params);
        const habitId = parseId.id;
        deleteHabit(habitId,userId);
        return reply.status(204);
    });
    app.delete<{Params:{id:string;date:string}}>("/:id/checkins/:date",async (req,reply)=>{
        const userId = req.user.sub;
        const parseId = idSchema.parse(req.params);
        const habitId = parseId.id;
        const parseDate = dateSchema.parse(req.params);
        const habitDate = parseDate.date;

        deleteCheckin(habitId, habitDate,userId);
        return reply.status(204);
    });
}