import prisma from '../../lib/prisma.js';

export interface LandingStats {
  activeCourses: number;
  activeStudents: number;
  activeMentors: number;
}

// Cache in-memory ringan: landing dipanggil publik dan angkanya jarang berubah,
// jadi cukup di-refresh tiap beberapa menit untuk mengurangi query berulang.
const CACHE_TTL_MS = 5 * 60 * 1000;
let cache: { data: LandingStats; expiresAt: number } | null = null;

export const statsService = {
  async getLandingStats(): Promise<LandingStats> {
    if (cache && cache.expiresAt > Date.now()) return cache.data;

    const [activeCourses, activeStudents, activeMentors] = await Promise.all([
      prisma.course.count({ where: { status: 'PUBLISHED' } }),
      prisma.user.count({ where: { role: 'STUDENT', status: 'ACTIVE' } }),
      prisma.user.count({ where: { role: 'MENTOR', status: 'ACTIVE' } }),
    ]);

    const data: LandingStats = { activeCourses, activeStudents, activeMentors };
    cache = { data, expiresAt: Date.now() + CACHE_TTL_MS };
    return data;
  },
};
