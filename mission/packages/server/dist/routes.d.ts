import type { FastifyInstance } from "fastify";
export declare function registerRoutes(app: FastifyInstance, opts: {
    workdir: string;
}): Promise<void>;
