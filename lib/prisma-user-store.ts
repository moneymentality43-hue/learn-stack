import { prisma } from "@/lib/prisma";
import type { UserStore } from "@/lib/auth-service";

export const prismaUserStore: UserStore = {
  async findByUsername(username: string) {
    return prisma.user.findUnique({ where: { username } });
  },
  async findByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } });
  },
  async findByIdentifier(identifier: string) {
    if (identifier.includes("@")) {
      return prisma.user.findUnique({ where: { email: identifier } });
    }
    return prisma.user.findFirst({
      where: {
        OR: [{ username: identifier }, { email: identifier }],
      },
    });
  },
  async findById(id: string) {
    return prisma.user.findUnique({ where: { id } });
  },
  async createUser(data) {
    return prisma.user.create({ data });
  },
};