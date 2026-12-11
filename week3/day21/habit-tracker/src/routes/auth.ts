import type { FastifyInstance } from "fastify";
import z, { jwt } from "zod";
import { login, registerUser } from "../services/auth.js";
const UserSchema = z.object({
    email: z.email(),
    password: z.string()
});
export type User= z.infer<typeof UserSchema>;
export async function authRoutes(app: FastifyInstance){
    app.post("/signup",async (req,reply)=>{
        const data = req.body;
        const parsed: User= UserSchema.parse(data)
        const user = await registerUser(parsed);
        return reply.status(201).send(user);
    });
    app.post("/login",async (req,reply)=>{
        const data = req.body;
        const parsed: User = UserSchema.parse(data);
        const user = await login(parsed);
        const token = await reply.jwtSign({sub:user.id,email:user.email})
        return reply.send({token:token});
    });

}