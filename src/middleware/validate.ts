import type { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';

export const validate = (schema: ZodSchema) => {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      if ((parsed as any).body !== undefined) {
        req.body = (parsed as any).body;
      }
      if ((parsed as any).params !== undefined) {
        req.params = (parsed as any).params;
      }
      if ((parsed as any).query !== undefined && typeof req.query === 'object') {
        Object.assign(req.query, (parsed as any).query);
      }
      next();
    } catch (error) {
      next(error);
    }
  };
};
