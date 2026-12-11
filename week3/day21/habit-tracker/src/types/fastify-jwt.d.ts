import "@fastify/jwt";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string; email: string };  // what you sign; match the type of usersTable.id
    user:    { sub: string; email: string };  // what req.user holds after verifying
  }
}