import bcrypt from 'bcrypt';
import prisma from '../../lib/prisma.js';
import { config } from '../../config/index.js';
import { trySendTemplated } from '../../lib/mailer.js';
import { notificationService } from '../notification/notification.service.js';
import type {
  BulkCreateInput,
  ChangeRoleInput,
  CreateAccountInput,
  UpdateMentorStatusInput,
  UpdateUserInput,
} from './user.validator.js';

const ROOT_ADMIN_EMAIL = 'himsika@cs.unsika.ac.id';
const ROOT_ADMIN_ROLE = 'ROOT_ADMIN';

const ROLE_LABEL_ID: Record<string, string> = {
  ROOT_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  MENTOR: 'Mentor',
  STUDENT: 'Student',
};

/**
 * Email undangan saat admin membuat akun. Untuk akun PENDING, pengguna diarahkan
 * mengaktifkan akun (mengisi nama + password). Untuk akun yang sudah aktif
 * (mis. impor massal), pengguna diarahkan langsung login. Best-effort: kegagalan
 * SMTP tidak menggagalkan pembuatan akun.
 */
async function sendAccountInvitation(args: {
  to: string;
  name?: string | null;
  role: string;
  pending: boolean;
}) {
  const roleLabel = ROLE_LABEL_ID[args.role] ?? args.role;
  const greeting = `Halo ${args.name ?? ''},`.trim();
  const actionUrl = args.pending
    ? `${config.frontendUrl}/register?email=${encodeURIComponent(args.to)}`
    : `${config.frontendUrl}/login`;
  const actionLabel = args.pending ? 'Aktifkan Akun' : 'Masuk ke LMS';

  const body = args.pending
    ? `
        <p>Akun <strong>${roleLabel}</strong> untuk Anda telah dibuat oleh pengurus HIMSIKA pada LMS HIMSIKA.</p>
        <p>Untuk mulai menggunakannya, aktifkan akun Anda terlebih dahulu (mengisi nama dan membuat password) menggunakan email <strong>${args.to}</strong>.</p>
        <div style="margin:20px 0;"><a href="${actionUrl}" style="background:#1e3a5f;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;display:inline-block;">${actionLabel}</a></div>
        <p style="color:#64748b;font-size:13px;">Jika tombol tidak berfungsi, buka tautan ini: <br/>${actionUrl}</p>
      `
    : `
        <p>Akun <strong>${roleLabel}</strong> untuk Anda telah dibuat oleh pengurus HIMSIKA pada LMS HIMSIKA dan sudah aktif.</p>
        <p>Silakan login menggunakan email <strong>${args.to}</strong> beserta password yang diberikan pengurus. Jika Anda belum/lupa password, gunakan fitur <em>Lupa Password</em> di halaman login.</p>
        <div style="margin:20px 0;"><a href="${actionUrl}" style="background:#1e3a5f;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;display:inline-block;">${actionLabel}</a></div>
      `;

  await trySendTemplated({
    to: args.to,
    subject: 'Akun LMS HIMSIKA Anda Telah Dibuat',
    heading: 'Selamat datang di LMS HIMSIKA',
    greeting,
    body,
  });
}

const USER_LIST_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  status: true,
  mentorStatus: true,
  bio: true,
  avatarUrl: true,
  linkedinUrl: true,
  githubUrl: true,
  portfolioUrl: true,
  createdAt: true,
} as const;

const USER_DETAIL_SELECT = {
  ...USER_LIST_SELECT,
  updatedAt: true,
} as const;

/** Cegah modifikasi terhadap akun root admin (proteksi penuh). */
function assertNotRootAdmin(user: { email: string; role: string }) {
  if (user.email === ROOT_ADMIN_EMAIL || user.role === ROOT_ADMIN_ROLE) {
    throw { statusCode: 403, message: 'Root Admin tidak dapat dimodifikasi' };
  }
}

/** Hanya root admin yang boleh memanage role admin (promote/demote). */
function assertCanManageRole(requesterRole: string, targetRole: string, newRole?: string) {
  const adminRoles = ['ADMIN', ROOT_ADMIN_ROLE];
  const involvesAdmin =
    adminRoles.includes(targetRole) || (newRole && adminRoles.includes(newRole));
  if (involvesAdmin && requesterRole !== ROOT_ADMIN_ROLE) {
    throw { statusCode: 403, message: 'Hanya Root Admin yang dapat mengelola role Admin' };
  }
}

/** Admin biasa tidak boleh memanage akun admin/root_admin lain. */
function assertCanManageAdminAccount(requesterRole: string, targetRole: string) {
  if (
    requesterRole !== ROOT_ADMIN_ROLE &&
    (targetRole === 'ADMIN' || targetRole === ROOT_ADMIN_ROLE)
  ) {
    throw { statusCode: 403, message: 'Anda tidak memiliki akses untuk mengelola akun ini' };
  }
}

export const userService = {
  async getAll(filters?: { role?: string; status?: string }) {
    const where: Record<string, unknown> = {};
    if (filters?.role) where.role = filters.role;
    if (filters?.status) where.status = filters.status;

    return prisma.user.findMany({
      where,
      select: USER_LIST_SELECT,
      orderBy: { createdAt: 'desc' },
    });
  },

  async getSuperAdmins() {
    return prisma.user.findMany({
      where: { role: 'ROOT_ADMIN' },
      select: { id: true, name: true, avatarUrl: true, role: true },
    });
  },

  async getById(id: string) {
    const user = await prisma.user.findUnique({ where: { id }, select: USER_DETAIL_SELECT });
    if (!user) throw { statusCode: 404, message: 'User tidak ditemukan' };
    return user;
  },

  async update(id: string, data: UpdateUserInput, requesterId: string, requesterRole: string) {
    const isStaff = requesterRole === ROOT_ADMIN_ROLE || requesterRole === 'ADMIN';
    if (!isStaff && id !== requesterId) {
      throw { statusCode: 403, message: 'Anda hanya bisa mengubah profil sendiri' };
    }
    return prisma.user.update({
      where: { id },
      data,
      select: USER_DETAIL_SELECT,
    });
  },

  async updateAvatar(id: string, avatarUrl: string) {
    return prisma.user.update({
      where: { id },
      data: { avatarUrl },
      select: { id: true, avatarUrl: true },
    });
  },

  async createAccount(data: CreateAccountInput, requesterRole: string) {
    assertCanManageRole(requesterRole, 'STUDENT', data.role);

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw { statusCode: 409, message: 'Email sudah terdaftar' };

    const created = await prisma.user.create({
      data: {
        email: data.email,
        role: data.role,
        status: 'PENDING',
        mentorStatus: data.role === 'MENTOR' ? 'APPROVED' : undefined,
      },
      select: { id: true, email: true, name: true, role: true, status: true, createdAt: true },
    });

    await sendAccountInvitation({
      to: created.email,
      name: created.name,
      role: created.role,
      pending: true,
    });

    return created;
  },

  async changeRole(id: string, data: ChangeRoleInput, _requesterId: string, requesterRole: string) {
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) throw { statusCode: 404, message: 'User tidak ditemukan' };

    assertNotRootAdmin(target);
    assertCanManageRole(requesterRole, target.role, data.role);

    return prisma.user.update({
      where: { id },
      data: {
        role: data.role,
        mentorStatus: data.role === 'MENTOR' ? 'APPROVED' : undefined,
      },
      select: { id: true, email: true, name: true, role: true, status: true, avatarUrl: true },
    });
  },

  async activate(id: string, requesterRole: string) {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) throw { statusCode: 404, message: 'Akun tidak ditemukan' };
    assertNotRootAdmin(user);
    assertCanManageAdminAccount(requesterRole, user.role);
    return prisma.user.update({
      where: { id },
      data: { status: 'ACTIVE' },
      select: { id: true, email: true, name: true, status: true, avatarUrl: true },
    });
  },

  async deactivate(id: string, requesterRole: string) {
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) throw { statusCode: 404, message: 'Akun tidak ditemukan' };
    assertNotRootAdmin(target);
    assertCanManageAdminAccount(requesterRole, target.role);
    return prisma.user.update({
      where: { id },
      data: { status: 'INACTIVE' },
      select: { id: true, email: true, name: true, status: true },
    });
  },

  async deleteAccount(id: string, requesterRole: string) {
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) throw { statusCode: 404, message: 'Akun tidak ditemukan' };
    assertNotRootAdmin(target);
    assertCanManageAdminAccount(requesterRole, target.role);
    if (target.status === 'ACTIVE') {
      throw { statusCode: 400, message: 'Hanya akun non-aktif yang bisa dihapus' };
    }
    await prisma.user.delete({ where: { id } });
    return { id };
  },

  async bulkCreateStudents(data: BulkCreateInput) {
    const results: Array<{ email: string; status: string; reason?: string; id?: string }> = [];
    for (const student of data.students) {
      const existing = await prisma.user.findUnique({ where: { email: student.email } });
      if (existing) {
        results.push({ email: student.email, status: 'skipped', reason: 'Email sudah terdaftar' });
        continue;
      }
      const hashedPassword = await bcrypt.hash(student.password, 10);
      const user = await prisma.user.create({
        data: {
          email: student.email,
          name: student.name,
          password: hashedPassword,
          role: 'STUDENT',
          status: 'ACTIVE',
        },
        select: { id: true, email: true, name: true },
      });
      await sendAccountInvitation({
        to: user.email,
        name: user.name,
        role: 'STUDENT',
        pending: false,
      });
      results.push({ email: user.email, status: 'created', id: user.id });
    }
    return results;
  },

  // ── Pengajuan Mentor ──

  async getAllMentorApplications(status?: string) {
    const where: Record<string, unknown> = {};
    if (status && status !== 'ALL') where.status = status;
    return prisma.mentorApplication.findMany({
      where,
      include: {
        user: {
          select: { id: true, email: true, name: true, avatarUrl: true, role: true, status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async getPendingMentors() {
    return prisma.mentorApplication.findMany({
      where: { status: 'PENDING' },
      include: { user: { select: { id: true, email: true, name: true, avatarUrl: true } } },
      orderBy: { createdAt: 'desc' },
    });
  },

  async getPendingMentorCount() {
    return prisma.mentorApplication.count({ where: { status: 'PENDING' } });
  },

  async updateMentorStatus(id: string, data: UpdateMentorStatusInput) {
    const application = await prisma.mentorApplication.findUnique({
      where: { id },
      include: { user: true },
    });
    if (!application) throw { statusCode: 404, message: 'Pengajuan tidak ditemukan' };
    if (application.status !== 'PENDING') {
      throw { statusCode: 400, message: 'Pengajuan sudah diproses' };
    }

    const updated = await prisma.mentorApplication.update({
      where: { id },
      data: { status: data.status, adminNote: data.adminNote },
    });

    if (data.status === 'APPROVED') {
      await prisma.user.update({
        where: { id: application.userId },
        data: { role: 'MENTOR', mentorStatus: 'APPROVED' },
      });
      await notificationService.create({
        userId: application.userId,
        type: 'MENTOR_APPLICATION',
        title: 'Pengajuan Mentor Disetujui',
        message: 'Selamat, pengajuan mentor Anda disetujui.',
        data: { applicationId: id },
      });
      await trySendTemplated({
        to: application.user.email,
        subject: 'Pengajuan Mentor Disetujui',
        heading: 'Selamat, pengajuan mentor Anda disetujui',
        greeting: `Halo ${application.user.name ?? ''},`.trim(),
        body: `
          <p>Pengajuan Anda untuk menjadi mentor di LMS HIMSIKA telah disetujui. Sekarang Anda
          sudah bisa membuat course dan membimbing student di platform kami.</p>
          ${data.adminNote ? `<p><strong>Catatan admin:</strong> ${data.adminNote}</p>` : ''}
        `,
      });
    } else {
      await prisma.user.update({
        where: { id: application.userId },
        data: { mentorStatus: 'REJECTED' },
      });
      await notificationService.create({
        userId: application.userId,
        type: 'MENTOR_APPLICATION',
        title: 'Pengajuan Mentor Ditolak',
        message: 'Pengajuan mentor Anda belum dapat disetujui.',
        data: { applicationId: id, adminNote: data.adminNote },
      });
      await trySendTemplated({
        to: application.user.email,
        subject: 'Pengajuan Mentor Belum Disetujui',
        heading: 'Pengajuan mentor belum disetujui',
        greeting: `Halo ${application.user.name ?? ''},`.trim(),
        body: `
          <p>Setelah ditinjau, pengajuan Anda untuk menjadi mentor belum bisa kami setujui saat ini.
          Anda tetap dapat mengajukan ulang setelah memperkuat portofolio atau pengalaman.</p>
          ${data.adminNote ? `<p><strong>Catatan admin:</strong> ${data.adminNote}</p>` : ''}
        `,
      });
    }

    return updated;
  },

  async requestMentor(
    userId: string,
    data: { reason: string; expertise: string; portfolioLink?: string; cvUrl?: string },
  ) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw { statusCode: 404, message: 'User tidak ditemukan' };
    if (user.role !== 'STUDENT') {
      throw { statusCode: 400, message: 'Hanya mahasiswa yang bisa mengajukan menjadi mentor' };
    }

    const existing = await prisma.mentorApplication.findFirst({
      where: { userId, status: 'PENDING' },
    });
    if (existing) throw { statusCode: 400, message: 'Pengajuan Anda masih dalam review' };

    const application = await prisma.mentorApplication.create({
      data: {
        userId,
        reason: data.reason,
        expertise: data.expertise,
        portfolioLink: data.portfolioLink,
        cvUrl: data.cvUrl,
        status: 'PENDING',
      },
    });

    await prisma.user.update({ where: { id: userId }, data: { mentorStatus: 'PENDING' } });

    const admins = await prisma.user.findMany({
      where: { role: { in: ['ADMIN', 'ROOT_ADMIN'] }, status: 'ACTIVE' },
      select: { id: true, email: true },
    });

    await Promise.all(
      admins.map((admin) =>
        notificationService.create({
          userId: admin.id,
          type: 'MENTOR_APPLICATION',
          title: 'Pengajuan Mentor Baru',
          message: `${user.name ?? user.email} mengajukan diri sebagai mentor.`,
          data: { applicationId: application.id },
        }),
      ),
    );

    if (admins.length > 0) {
      await trySendTemplated({
        to: admins.map((a) => a.email),
        subject: `Pengajuan Mentor: ${user.name ?? user.email}`,
        heading: 'Pengajuan mentor baru',
        body: `
          <p>Ada pengajuan mentor baru yang menunggu review.</p>
          <ul>
            <li><strong>Nama:</strong> ${user.name ?? '-'}</li>
            <li><strong>Email:</strong> ${user.email}</li>
            <li><strong>Bidang keahlian:</strong> ${data.expertise}</li>
            <li><strong>Alasan:</strong> ${data.reason}</li>
            <li><strong>Portfolio:</strong> ${data.portfolioLink ?? '-'}</li>
          </ul>
          <p>Silakan masuk ke dashboard admin untuk meninjau pengajuan ini.</p>
        `,
      });
    }

    return application;
  },

  async getMyMentorApplications(userId: string) {
    return prisma.mentorApplication.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  },
};
