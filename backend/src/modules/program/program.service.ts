import prisma from '../../lib/prisma.js';

interface ProgramData {
  title?: string;
  description?: string;
  thumbnail?: string;
  link?: string;
  category?: string;
  status?: string;
}

export const programService = {
  async create(data: ProgramData & { title: string }) {
    return prisma.program.create({ data });
  },

  async getAll(status?: string) {
    const where = status && status !== 'ALL' ? { status } : {};
    return prisma.program.findMany({ where, orderBy: { createdAt: 'desc' } });
  },

  async getById(id: string) {
    const program = await prisma.program.findUnique({ where: { id } });
    if (!program) throw { statusCode: 404, message: 'Program tidak ditemukan' };
    return program;
  },

  async update(id: string, data: ProgramData) {
    const program = await prisma.program.findUnique({ where: { id } });
    if (!program) throw { statusCode: 404, message: 'Program tidak ditemukan' };
    return prisma.program.update({ where: { id }, data });
  },

  async delete(id: string) {
    const program = await prisma.program.findUnique({ where: { id } });
    if (!program) throw { statusCode: 404, message: 'Program tidak ditemukan' };
    await prisma.program.delete({ where: { id } });
    return { id };
  },
};
