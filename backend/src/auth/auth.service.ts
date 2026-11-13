import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import {
  User,
  StudentProfile,
  StudentAttendance,
  LoginHistory,
  PasswordResetOtp,
  PlatformSetting,
  AuditLog,
  StudentCourse,
} from '../entities';
import { PasswordUtil } from '../common/password.util';
import { EmailService } from '../common/email.service';

interface FailedLoginRecord {
  attempts: number;
  lockedUntil: number | null;
  lastAttemptTime: number;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  // Enterprise Security Shield: In-memory sliding lockout cache for brute-force & credential stuffing defense
  private failedAttempts = new Map<string, FailedLoginRecord>();
  // Pre-computed PBKDF2 hash so non-existent account verification consumes identical computation time (anti-timing attack)
  private readonly DUMMY_HASH = 'pbkdf2_sha256$720000$LXWckjsl6TKcBXVDWVeIIw$7Wk6JOtltZhzwystdMuk15e1x8Mj7Y90Y+bg2Geoiyw=';

  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(StudentProfile)
    private studentProfileRepo: Repository<StudentProfile>,
    @InjectRepository(StudentAttendance)
    private attendanceRepo: Repository<StudentAttendance>,
    @InjectRepository(LoginHistory)
    private loginHistoryRepo: Repository<LoginHistory>,
    @InjectRepository(PasswordResetOtp)
    private otpRepo: Repository<PasswordResetOtp>,
    @InjectRepository(PlatformSetting)
    private platformSettingRepo: Repository<PlatformSetting>,
    @InjectRepository(AuditLog)
    private auditLogRepo: Repository<AuditLog>,
    @InjectRepository(StudentCourse)
    private studentCourseRepo: Repository<StudentCourse>,
    private jwtService: JwtService,
    private emailService: EmailService,
  ) {
    // Periodic memory cleanup every 15 minutes to keep cache compact
    setInterval(() => {
      const now = Date.now();
      for (const [key, record] of this.failedAttempts.entries()) {
        if (now - record.lastAttemptTime > 2 * 60 * 60 * 1000 && (!record.lockedUntil || now > record.lockedUntil)) {
          this.failedAttempts.delete(key);
        }
      }
    }, 15 * 60 * 1000);
  }

  async login(loginDto: any, ip?: string, userAgent?: string) {
    const rawIdentifier = (
      loginDto.email ||
      loginDto.username ||
      ''
    ).trim().toLowerCase();
    const password = String(loginDto.password || '');

    // 1. Strict Input Validation & Length Defense
    if (!rawIdentifier || !password) {
      throw new BadRequestException('Email/username and password are required.');
    }
    if (rawIdentifier.length > 254 || password.length > 128) {
      throw new BadRequestException('Invalid credentials format.');
    }
    if (rawIdentifier.includes('\0') || password.includes('\0')) {
      throw new BadRequestException('Malformed characters detected.');
    }

    const cleanIp = (ip || 'unknown').replace(/[^a-zA-Z0-9.:_-]/g, '');
    const accountKey = `acc:${rawIdentifier}`;
    const ipKey = `ip:${cleanIp}`;
    const now = Date.now();

    // 2. Lockout Guard: Check if Account or IP is temporarily locked
    const accountRecord = this.failedAttempts.get(accountKey);
    const ipRecord = this.failedAttempts.get(ipKey);

    if (accountRecord?.lockedUntil && now < accountRecord.lockedUntil) {
      const remainingMins = Math.max(1, Math.ceil((accountRecord.lockedUntil - now) / 60000));
      throw new UnauthorizedException(
        `Security Alert: Account temporarily locked due to repeated failed login attempts. Please try again in ${remainingMins} minute(s) or use Forgot Password.`,
      );
    }

    if (ipRecord?.lockedUntil && now < ipRecord.lockedUntil) {
      const remainingMins = Math.max(1, Math.ceil((ipRecord.lockedUntil - now) / 60000));
      throw new UnauthorizedException(
        `Security Alert: Too many failed login attempts from your IP. Access locked for ${remainingMins} minute(s).`,
      );
    }

    // 3. Constant-Time Timing Attack Mitigation
    const user = await this.userRepo
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.student_profile', 'student_profile')
      .leftJoinAndSelect('user.staff_profile', 'staff_profile')
      .where('LOWER(user.email) = :identifier OR LOWER(user.username) = :identifier', {
        identifier: rawIdentifier,
      })
      .getOne();

    // If user does not exist, run dummy verification to prevent timing attack enumeration
    const isMatch = user
      ? PasswordUtil.verifyPassword(password, user.password)
      : PasswordUtil.verifyPassword(password, this.DUMMY_HASH);

    if (!user || !isMatch) {
      // Record failed attempt
      const newAccountAttempts = (accountRecord?.attempts || 0) + 1;
      const newIpAttempts = (ipRecord?.attempts || 0) + 1;

      let lockDurationMs = 0;
      if (newAccountAttempts >= 10 || newIpAttempts >= 10) {
        lockDurationMs = 60 * 60 * 1000; // 60 minutes
      } else if (newAccountAttempts >= 5 || newIpAttempts >= 5) {
        lockDurationMs = 15 * 60 * 1000; // 15 minutes
      }

      const lockedUntil = lockDurationMs > 0 ? now + lockDurationMs : null;

      this.failedAttempts.set(accountKey, {
        attempts: newAccountAttempts,
        lockedUntil,
        lastAttemptTime: now,
      });

      this.failedAttempts.set(ipKey, {
        attempts: newIpAttempts,
        lockedUntil,
        lastAttemptTime: now,
      });

      // Automated Lockout Alerting
      if (lockedUntil) {
        const lockMins = Math.round(lockDurationMs / 60000);
        this.auditLogRepo.save({
          action: `Security Lockout Triggered: ${newAccountAttempts} failed login attempts for [${rawIdentifier}] from IP ${cleanIp}`,
          ip_address: cleanIp,
          target_model: 'SecurityShield',
        }).catch(() => {});

        const adminAlertEmail = process.env.ADMIN_ALERT_EMAIL || 'hadescore.apex.technologies@gmail.com';
        const adminSubject = `🚨 Security Alert: Brute-Force Lockout on ${rawIdentifier}`;
        const adminBody = `Hadescore Security Shield triggered an automated defense lockout.\n\nLOCKOUT DETAILS\n--------------------------------------------------\nTarget Account: ${rawIdentifier}\nAttacking IP: ${cleanIp}\nDevice / User-Agent: ${userAgent || 'Unknown'}\nConsecutive Failed Attempts: ${newAccountAttempts}\nAction Taken: Account & IP locked for ${lockMins} minutes\nTimestamp: ${new Date().toUTCString()}\n--------------------------------------------------\n\nSecurity Recommendation:\nIf this was an unauthorized intrusion or dictionary attack, consider blacklisting IP ${cleanIp}.`;

        // 1. Dispatch technical alert to Super Admin
        this.emailService.sendEmailAsync(adminAlertEmail, adminSubject, adminBody);

        // 2. Dispatch security notification to the affected user/student
        if (user && user.email) {
          const userSubject = 'Security Notice: Multiple failed sign-in attempts on your account';
          const userBody = `Hello ${user.first_name || 'Hadescore Member'},\n\nOur security system detected ${newAccountAttempts} consecutive failed login attempts on your account.\n\nSECURITY DETAILS\n--------------------------------------------------\nAccount Email: ${user.email}\nSecurity Action: Account temporarily locked for ${lockMins} minutes\nIP Address: ${cleanIp}\nTimestamp: ${new Date().toUTCString()}\n--------------------------------------------------\n\nHow to unlock your account:\n• If this was you and you forgot your password, you can instantly unlock your account right now by using "Forgot Password" on the login page to reset your password with a 6-digit OTP.\n• If you did not attempt to sign in, your account is protected by our security shield. We recommend resetting your password once unlocked.\n\nHadescore Security Operations`;
          this.emailService.sendEmailAsync(user.email, userSubject, userBody);
        }

        throw new UnauthorizedException(
          `Security Alert: Too many failed login attempts. Access temporarily locked for ${lockMins} minutes to protect your account.`,
        );
      }

      const remainingAttempts = Math.max(0, 5 - newAccountAttempts);
      throw new UnauthorizedException(
        remainingAttempts > 0
          ? `Invalid email or password. ${remainingAttempts} attempt(s) remaining before temporary security lockout.`
          : 'Invalid email or password.',
      );
    }

    // 4. Successful Authentication: Reset failed attempt counters immediately
    this.failedAttempts.delete(accountKey);
    this.failedAttempts.delete(ipKey);

    const todayStr = new Date().toISOString().split('T')[0];
    const isStudent = user.role?.toUpperCase() === 'STUDENT';

    // Student specific expiration & attendance check
    if (isStudent && user.student_profile) {
      const profile = user.student_profile;
      if (profile.expiration_date && profile.expiration_date < todayStr) {
        if (user.is_active) {
          user.is_active = false;
          await this.userRepo.update(user.id, { is_active: false });
        }
        throw new UnauthorizedException(
          `Your Course Access has Expired (ended on ${profile.expiration_date}). Please contact your administrator.`,
        );
      }

      // Record daily attendance if not already recorded
      const existingAttendance = await this.attendanceRepo.findOne({
        where: { student_id: user.id, date: todayStr },
      });
      if (!existingAttendance) {
        await this.attendanceRepo.save({
          student_id: user.id,
          date: todayStr,
          status: 'present',
        });
        profile.last_attendance_date = todayStr;
        profile.current_streak = (profile.current_streak || 0) + 1;
        if (profile.current_streak > (profile.highest_streak || 0)) {
          profile.highest_streak = profile.current_streak;
        }
        await this.studentProfileRepo.save(profile);
      }
    }

    if (!user.is_active) {
      throw new UnauthorizedException(
        'This account is inactive. Please contact system administrator.',
      );
    }

    // Session token handling for student single-active-device protection
    let prevSessionId = user.session_token;
    let newSessionToken = user.session_token;

    if (isStudent) {
      newSessionToken = crypto.randomUUID();
      user.session_token = newSessionToken;
      await this.userRepo.update(user.id, { session_token: newSessionToken });

      // If user logged in elsewhere previously, dispatch concurrent alert email
      if (prevSessionId) {
        this.emailService.sendEmailAsync(
          'hadescore.apex.technologies@gmail.com',
          `⚠️ Security Alert: Concurrent Login Detected for ${user.email}`,
          `Hadescore LMS Security Notification\n\nA concurrent login override was detected for student account:\n• User: ${user.first_name} ${user.last_name} (${user.email})\n• Time: ${new Date().toISOString()}\n• IP: ${ip || 'Unknown'}\n• Device: ${userAgent || 'Browser'}\n\nSecurity Action: Previous session token has been automatically invalidated to prevent account sharing.`,
        );
      }
    }

    // Record login history asynchronously
    setImmediate(async () => {
      try {
        await this.loginHistoryRepo.save({
          user_id: user.id,
          ip_address: ip,
          user_agent: userAgent,
        });
      } catch (err) {
        this.logger.warn(`Could not log login history: ${err}`);
      }
    });

    // Query enrolled course titles for student
    let courseTitles: string[] = [];
    if (isStudent) {
      const enrolledCourses = await this.studentCourseRepo.find({
        where: { student_id: user.id },
        relations: {course:true} as any,
      });
      courseTitles = enrolledCourses
        .map((sc) => sc.course?.title)
        .filter(Boolean) as string[];
    }

    const payload = {
      user_id: user.id,
      id: user.id,
      email: user.email,
      role: user.role,
      first_name: user.first_name,
      last_name: user.last_name,
      session_id: newSessionToken || '',
      session_token: newSessionToken || '',
      courses: courseTitles,
    };

    // 100-year lifetime (matches Django SimpleJWT setting)
    const tokenLifetime = 100 * 365 * 24 * 3600;
    const access = this.jwtService.sign(payload, { expiresIn: tokenLifetime });
    const refresh = this.jwtService.sign(payload, { expiresIn: tokenLifetime });

    let cleanFirst = (user.first_name || '').trim();
    let cleanLast = (user.last_name || '').trim();
    if (cleanLast.includes('@')) cleanLast = '';
    if (cleanFirst.includes('@')) cleanFirst = cleanFirst.split('@')[0];
    const cleanFullName = `${cleanFirst} ${cleanLast}`.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '').trim();
    const fallbackName = user.role?.toUpperCase() === 'SUPER_ADMIN' ? 'Admin' : user.role?.toUpperCase() === 'STAFF' ? 'Mentor' : 'Student';
    const finalDisplayName = cleanFullName || fallbackName;

    try {
      const roleLabel = user.role?.toUpperCase() === 'SUPER_ADMIN' ? 'Root Admin' : user.role?.toUpperCase() === 'STAFF' ? 'Staff Mentor' : 'Student';
      await this.auditLogRepo.save({
        user_id: user.id,
        action: `${roleLabel} Login: ${finalDisplayName} signed into the platform`,
        ip_address: ip || '127.0.0.1',
        target_model: 'User',
        target_id: String(user.id),
      });
    } catch {
      // non-blocking
    }

    return {
      access,
      refresh,
      user: {
        id: user.id,
        email: user.email,
        name: finalDisplayName,
        role: user.role,
        first_name: cleanFirst || fallbackName,
        last_name: cleanLast,
        is_staff: user.is_staff,
        is_superuser: user.is_superuser,
        courses: courseTitles,
        student_type: user.student_profile?.student_type || (user.student_profile?.enrolled_categories?.length ? 'LIVE_CLASS' : 'COURSE'),
        assigned_staff_id: user.student_profile?.assigned_staff_id || user.student_profile?.mentor_id || null,
        enrolled_categories: user.student_profile?.enrolled_categories || [],
      },
    };
  }

  async refreshToken(refreshToken: string) {
    if (!refreshToken) {
      throw new BadRequestException('Refresh token is required.');
    }
    try {
      const decoded: any = this.jwtService.verify(refreshToken);
      const user = await this.userRepo.findOne({
        where: { id: decoded.user_id || decoded.id },
      });
      if (!user || !user.is_active) {
        throw new UnauthorizedException('User inactive or not found.');
      }

      const payload = {
        user_id: user.id,
        id: user.id,
        email: user.email,
        role: user.role,
        first_name: user.first_name,
        last_name: user.last_name,
        session_id: user.session_token || '',
        session_token: user.session_token || '',
      };

      const access = this.jwtService.sign(payload, {
        expiresIn: 100 * 365 * 24 * 3600,
      });
      return { access };
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token.');
    }
  }

  async forgotPassword(email: string, ip?: string) {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) {
      throw new BadRequestException('Email address is required.');
    }

    const user = await this.userRepo.findOne({
      where: { email: cleanEmail },
    });

    if (!user) {
      throw new BadRequestException(
        'No registered account found with this email address. Please check your email or contact support.',
      );
    }

    if (!user.is_active) {
      throw new BadRequestException(
        'This account has been deactivated. Please contact support for assistance.',
      );
    }

    // Invalidate existing unused OTPs for this user
    await this.otpRepo.update(
      { user_id: user.id, is_used: false },
      { is_used: true },
    );

    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    await this.otpRepo.save({
      user_id: user.id,
      otp_code: otpCode,
      expires_at: expiresAt,
      is_used: false,
    });

    const recipientName =
      (user.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : user.username) || 'User';

    const subject = 'Hadescore LMS - Password Reset Verification Code';

    const textMessage = `Hello ${recipientName},\n\nWe received a request to reset the password for your Hadescore LMS account (${cleanEmail}).\n\nYour 6-digit verification code is:\n\n${otpCode}\n\nThis code will expire in 10 minutes.\n\nIf you did not request this change, please ignore this email or contact support.\n\nBest regards,\nHadescore LMS Security Team`;

    const htmlMessage = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Password Reset Verification</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 520px; background-color: #ffffff; border-radius: 20px; box-shadow: 0 12px 35px rgba(15, 23, 42, 0.07); border: 1px solid #e2e8f0; overflow: hidden;" cellspacing="0" cellpadding="0">
          <tr>
            <td style="background: linear-gradient(90deg, #0f172a 0%, #0d9488 100%); height: 6px;"></td>
          </tr>
          <tr>
            <td style="padding: 32px 32px 16px 32px; text-align: left;">
              <div style="display: inline-block; padding: 5px 12px; background-color: #f0fdfa; border: 1px solid #ccfbf1; border-radius: 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #0f766e; margin-bottom: 14px;">
                Hadescore LMS &bull; Security Center
              </div>
              <h1 style="margin: 0; font-size: 22px; font-weight: 800; color: #0f172a; letter-spacing: -0.02em;">Password Reset Verification</h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 8px 32px 24px 32px; font-size: 14px; line-height: 1.6; color: #475569;">
              <p style="margin: 0 0 14px 0;">Hello <strong style="color: #0f172a;">${recipientName}</strong>,</p>
              <p style="margin: 0 0 20px 0;">We received a request to reset your password for your account linked to <strong style="color: #0f172a;">${cleanEmail}</strong>. Please use the secure 6-digit verification code below to authorize this request:</p>
              
              <div style="background-color: #f8fafc; border: 1.5px dashed #cbd5e1; border-radius: 14px; padding: 22px 16px; text-align: center; margin: 24px 0;">
                <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #64748b; margin-bottom: 8px;">Your Verification Code</div>
                <div style="font-family: 'Courier New', Courier, monospace; font-size: 34px; font-weight: 800; letter-spacing: 10px; color: #0f172a; text-indent: 10px;">
                  ${otpCode}
                </div>
                <div style="font-size: 12px; font-weight: 600; color: #0d9488; margin-top: 10px;">
                  &bull; Valid for 10 minutes only
                </div>
              </div>

              <p style="margin: 0 0 12px 0; font-size: 13px; color: #64748b; line-height: 1.5;">
                Enter this verification code in the portal to set your new password. If you did not request a password reset, please ignore this email or notify your system administrator immediately.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 24px 32px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8; line-height: 1.5;">
              <p style="margin: 0 0 6px 0;">This is an automated security notification from Hadescore LMS.</p>
              <p style="margin: 0;">&copy; ${new Date().getFullYear()} Hadescore Technologies. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    this.emailService.sendEmailAsync(cleanEmail, subject, textMessage, htmlMessage);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: 'Requested password reset OTP',
      ip_address: ip,
    });

    return {
      statusCode: 200,
      detail: 'A verification code has been sent to your email address.',
      message: 'A verification code has been sent to your email address.',
    };
  }

  async resetPassword(dto: any) {
    const cleanEmail = (dto.email || '').trim().toLowerCase();
    const otp = (dto.otp || '').trim();
    const newPassword = dto.new_password || '';

    if (!cleanEmail || !otp || !newPassword) {
      throw new BadRequestException('Email, verification code, and new password are required.');
    }
    if (newPassword.length < 6) {
      throw new BadRequestException('Password must be at least 6 characters long.');
    }

    const user = await this.userRepo.findOne({
      where: { email: cleanEmail },
    });
    if (!user) {
      throw new BadRequestException('No registered account found with this email address.');
    }
    if (!user.is_active) {
      throw new BadRequestException('This account has been deactivated. Please contact support.');
    }

    const activeOtp = await this.otpRepo.findOne({
      where: { user_id: user.id, is_used: false },
      order: { created_at: 'DESC' },
    });

    if (
      !activeOtp ||
      activeOtp.otp_code !== otp ||
      new Date() > new Date(activeOtp.expires_at)
    ) {
      throw new BadRequestException('Invalid or expired verification code. Please request a new code.');
    }

    // Mark OTP as used
    activeOtp.is_used = true;
    await this.otpRepo.save(activeOtp);

    // Update password using Django-compatible PBKDF2
    const hashedPassword = PasswordUtil.hashPassword(newPassword);
    user.password = hashedPassword;
    await this.userRepo.save(user);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: 'Successfully reset password via OTP',
      ip_address: dto.ip,
    });

    // Send confirmation email
    const recipientName =
      (user.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : user.username) || 'User';

    const confirmSubject = 'Security Alert: Hadescore LMS Password Successfully Changed';
    const confirmText = `Hello ${recipientName},\n\nThe password for your Hadescore LMS account (${cleanEmail}) was successfully updated.\n\nIf you made this change, no further action is required.\n\nIf you did NOT make this change, please contact your administrator or support immediately.\n\nBest regards,\nHadescore LMS Security Team`;
    
    const confirmHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Password Changed Successfully</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #f8fafc; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 520px; background-color: #ffffff; border-radius: 20px; box-shadow: 0 12px 35px rgba(15, 23, 42, 0.07); border: 1px solid #e2e8f0; overflow: hidden;" cellspacing="0" cellpadding="0">
          <tr>
            <td style="background: linear-gradient(90deg, #10b981 0%, #0d9488 100%); height: 6px;"></td>
          </tr>
          <tr>
            <td style="padding: 32px 32px 16px 32px;">
              <div style="display: inline-block; padding: 5px 12px; background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 6px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #047857; margin-bottom: 14px;">
                Password Updated
              </div>
              <h1 style="margin: 0; font-size: 22px; font-weight: 800; color: #0f172a; letter-spacing: -0.02em;">Password Changed Successfully</h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 8px 32px 24px 32px; font-size: 14px; line-height: 1.6; color: #475569;">
              <p style="margin: 0 0 14px 0;">Hello <strong style="color: #0f172a;">${recipientName}</strong>,</p>
              <p style="margin: 0 0 16px 0;">The password for your Hadescore LMS account (<strong style="color: #0f172a;">${cleanEmail}</strong>) has been successfully reset.</p>
              <div style="background-color: #f8fafc; border-left: 4px solid #10b981; padding: 14px 16px; border-radius: 4px; font-size: 13px; color: #334155; margin: 18px 0;">
                If you made this change, you can now sign in with your new password. No further action is required.
              </div>
              <p style="margin: 16px 0 0 0; font-size: 12px; color: #e11d48; line-height: 1.5; font-weight: 500;">
                &bull; If you did NOT make this change, please contact your administrator or support immediately to secure your account.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding: 24px 32px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8; line-height: 1.5;">
              <p style="margin: 0 0 6px 0;">This is an automated security notification from Hadescore LMS.</p>
              <p style="margin: 0;">&copy; ${new Date().getFullYear()} Hadescore Technologies. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    this.emailService.sendEmailAsync(cleanEmail, confirmSubject, confirmText, confirmHtml);

    return {
      statusCode: 200,
      detail: 'Password has been successfully updated. You can now sign in with your new password.',
      message: 'Password has been successfully updated. You can now sign in with your new password.',
    };
  }

  async revokeAllSessions(adminUser: User, ip?: string) {
    let setting = await this.platformSettingRepo.findOne({
      where: { key: 'jwt_invalidated_at' },
    });
    const nowTimestamp = (Date.now() / 1000).toString();
    if (!setting) {
      setting = this.platformSettingRepo.create({
        key: 'jwt_invalidated_at',
        value: nowTimestamp,
        description: 'Timestamp of last global JWT session invalidation',
      });
    } else {
      setting.value = nowTimestamp;
    }
    await this.platformSettingRepo.save(setting);

    await this.auditLogRepo.save({
      user_id: adminUser.id,
      action: 'Revoked all active JWT sessions (platform-wide logouts).',
      ip_address: ip,
    });

    return {
      status: 'success',
      message: 'All active JWT sessions successfully revoked via token blacklist.',
    };
  }
}
