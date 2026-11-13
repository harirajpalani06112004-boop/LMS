import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, PlatformSetting } from '../entities';

export interface JwtPayload {
  user_id?: number;
  id?: number;
  email: string;
  role: string;
  session_id?: string;
  session_token?: string;
  iat?: number;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(PlatformSetting)
    private platformSettingRepository: Repository<PlatformSetting>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        process.env.JWT_SECRET ||
        'django-insecure-apex-lms-super-secret-key-102938',
    });
  }

  async validate(payload: JwtPayload) {
    const userId = payload.user_id || payload.id;
    if (!userId) {
      throw new UnauthorizedException('Invalid token payload');
    }

    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: {student_profile:true,staff_profile:true} as any,
    });

    if (!user || !user.is_active) {
      throw new UnauthorizedException(
        'Account is inactive or does not exist. Please contact administrator.',
      );
    }

    // Platform-wide token invalidation check
    const invalidationSetting = await this.platformSettingRepository.findOne({
      where: { key: 'jwt_invalidated_at' },
    });
    if (invalidationSetting && invalidationSetting.value && payload.iat) {
      const invalidTimestamp = parseFloat(invalidationSetting.value);
      // If setting is in seconds or ms
      const invalidTimeMs =
        invalidTimestamp > 1e11 ? invalidTimestamp : invalidTimestamp * 1000;
      const tokenIatMs = payload.iat * 1000;
      if (tokenIatMs < invalidTimeMs) {
        throw new UnauthorizedException(
          'Platform-wide logout executed. Please log in again.',
        );
      }
    }

    // Single active device session enforcement for students
    if (
      user.role?.toUpperCase() === 'STUDENT' &&
      user.session_token
    ) {
      const tokenSession = payload.session_id || payload.session_token;
      if (tokenSession && tokenSession !== user.session_token) {
        throw new UnauthorizedException(
          'You have been logged in from another device. Please log in again.',
        );
      }
    }

    return user;
  }
}
