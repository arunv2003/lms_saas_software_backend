import { z } from 'zod';

const permissionItemSchema = z.object({
  module: z.string().min(1, 'Module name is required'),
  actions: z.array(z.string()).default([]),
});

export const createRoleSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Role name must be at least 2 characters').max(80),
    description: z.string().max(300).optional().default(''),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional().default('ACTIVE'),
    permissions: z.array(permissionItemSchema).default([]),
  }),
});

export const updateRoleSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(80).optional(),
    description: z.string().max(300).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
    permissions: z.array(permissionItemSchema).optional(),
  }),
});

export const assignRoleSchema = z.object({
  body: z.object({
    userId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
    roleId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid role ID format').nullable().optional(),
    customRoleTitle: z.string().max(80).optional(),
  }),
});
