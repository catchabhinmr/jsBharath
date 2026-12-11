import Fastify, { type FastifyError } from "fastify";
import { habitRoutes } from "./routes/habits.js";
import {config} from "./config.js";
import { AppError } from "./errors.js";
import { ZodError } from "zod";
import { authRoutes } from "./routes/auth.js";
import fastifyJwt from "@fastify/jwt";
import { habitsTable } from "./db/schema.js";
function isFastifyError(err: unknown): err is FastifyError {
    return err instanceof Error && "statusCode" in err;
}
export function buildApp(){
    const app = Fastify({logger:true});
    app.get("/health",async ()=>({status:'ok',environment:`${config.NODE_ENV}`}));
    app.register(fastifyJwt,{
        secret: config.JWT_SECRET,
        sign: {expiresIn:"1h"}

    });
    app.register(authRoutes, {prefix:"/auth"});
    app.register(async (protectedApp)=>{
        protectedApp.addHook("onRequest",async (req, reply)=>{
            try{
                await req.jwtVerify();
            }catch{
                return reply.status(401).send({error: "Unauthorized"});
            }
        });
        protectedApp.register(habitRoutes,{prefix:"/habits"});
    })
    app.setErrorHandler((err,req,reply)=>{
        if(err instanceof AppError){
            return reply.status(err.statusCode).send({
                statusCode: err.statusCode,
                code: err.code ?? "BAD_REQUEST",
                message: err.message
            });
        }
        if(err instanceof ZodError){
            return reply.status(400).send({
                statusCode: 400,
                code:"VALIDATION_ERROR",
                message:"Invalid request",
            });
        }
        if(isFastifyError(err)){
            if(err.validation){
                return reply.status(400).send({
                    statusCode:400,
                    code: "VALIDATION_ERROR",
                    message: err.message
                });
            }
            if(err.statusCode && err.statusCode<500){
                return reply.status(err.statusCode).send({
                    statusCode:err.statusCode,
                    code: err.code?? "BAD_REQUEST",
                    message: err.message,
                });
            }
        }
        req.log.error(err);
        return reply.status(500).send({
            statusCode: 500,
            code: "INTERNAL_ERROR",
            message: 'Something went wrong'
        });
    });

    return app;
}
