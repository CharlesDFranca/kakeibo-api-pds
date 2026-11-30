import { LoginUseCase, LogoutUseCase } from '@/identity/app/use-cases/auth';
import { CurrentSessionId } from '@/core/decorators/current-session-id.decorator';
import { Public } from '@/core/decorators/public-route.decorator';
import {
    Controller,
    Post,
    HttpCode,
    HttpStatus,
    Body,
    Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { LoginDto } from '../dto/login.dto';

@Controller('auth')
export class AuthController {
    constructor(
        private readonly loginUseCase: LoginUseCase,
        private readonly logoutUseCase: LogoutUseCase,
    ) {}

    private sessionCookieOptions() {
        const configured = (process.env.COOKIE_SAMESITE ?? 'lax').toLowerCase();
        const sameSite = (['lax', 'strict', 'none'] as const).find((v) => v === configured) ?? 'lax';

        return {
            httpOnly: true,
            secure: sameSite === 'none' || process.env.COOKIE_SECURE !== 'false',
            sameSite,
            path: '/',
        } as const;
    }

    @Public()
    @Post('login')
    @HttpCode(HttpStatus.OK)
    async login(
        @Body() body: LoginDto,
        @Res({ passthrough: true }) response: Response,
    ): Promise<void> {
        const { sessionId } = await this.loginUseCase.execute({
            email: body.email,
            password: body.password,
        });

        response.cookie('session', sessionId, this.sessionCookieOptions());
    }

    @Post('logout')
    @HttpCode(HttpStatus.NO_CONTENT)
    async logout(
        @CurrentSessionId() sessionId: string,
        @Res({ passthrough: true }) response: Response,
    ) {
        await this.logoutUseCase.execute({ sessionId });

        response.clearCookie('session', this.sessionCookieOptions());
    }
}
