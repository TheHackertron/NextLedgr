import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import { User, RefreshToken, AuditLog } from './models';
import { authMiddleware, AuthRequest } from './middleware';
import {
    hashPassword,
    verifyPassword,
    generateSecureToken,
    createAuditEntry,
    registerSchema,
    loginSchema,
    onboardingSchema,
} from '@nextledgr/shared-utils';

const router = Router();

// ---- Helper: Generate Tokens ----
function generateAccessToken(userId: string): string {
    const secret: jwt.Secret = process.env.JWT_SECRET || 'dev-secret';
    return jwt.sign({ userId }, secret, {
        expiresIn: 900, // 15 minutes in seconds
    } as jwt.SignOptions);
}

async function generateRefreshToken(userId: string): Promise<string> {
    // Rotate: delete old refresh tokens for this user
    await RefreshToken.deleteMany({ userId });
    const token = generateSecureToken(64);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
    await RefreshToken.create({ userId, token, expiresAt });
    return token;
}

function getClientIp(req: Request): string {
    return (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || 'unknown';
}

// ---- POST /register ----
router.post('/register', async (req: Request, res: Response) => {
    try {
        const parsed = registerSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: parsed.error.issues[0].message });
        }

        const { email, password, name } = parsed.data;

        const existing = await User.findOne({ email: email.toLowerCase() });
        if (existing) {
            return res.status(409).json({ success: false, error: 'Email already registered' });
        }

        const passwordHash = await hashPassword(password);
        const user = await User.create({ email: email.toLowerCase(), passwordHash, name });

        const accessToken = generateAccessToken(user._id.toString());
        const refreshToken = await generateRefreshToken(user._id.toString());

        // Audit log
        await AuditLog.create(
            createAuditEntry({
                userId: user._id.toString(),
                action: 'user.register',
                entityType: 'user',
                entityId: user._id.toString(),
                ip: getClientIp(req),
                userAgent: req.headers['user-agent'] || '',
            })
        );

        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        res.status(201).json({
            success: true,
            data: { user: user.toJSON(), accessToken, expiresIn: 900 },
        });
    } catch (err: any) {
        res.status(500).json({ success: false, error: 'Registration failed' });
    }
});

// ---- POST /login ----
router.post('/login', async (req: Request, res: Response) => {
    try {
        const parsed = loginSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: parsed.error.issues[0].message });
        }

        const { email, password, mfaCode } = parsed.data;
        const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash +mfaSecret');
        if (!user) {
            return res.status(401).json({ success: false, error: 'Invalid credentials' });
        }

        const validPassword = await verifyPassword(user.passwordHash, password);
        if (!validPassword) {
            return res.status(401).json({ success: false, error: 'Invalid credentials' });
        }

        // MFA check
        if (user.mfaEnabled) {
            if (!mfaCode) {
                return res.status(200).json({ success: true, data: { mfaRequired: true } });
            }
            const valid = authenticator.verify({ token: mfaCode, secret: user.mfaSecret || '' });
            if (!valid) {
                return res.status(401).json({ success: false, error: 'Invalid MFA code' });
            }
        }

        const accessToken = generateAccessToken(user._id.toString());
        const refreshToken = await generateRefreshToken(user._id.toString());

        await AuditLog.create(
            createAuditEntry({
                userId: user._id.toString(),
                action: 'user.login',
                entityType: 'user',
                entityId: user._id.toString(),
                ip: getClientIp(req),
                userAgent: req.headers['user-agent'] || '',
            })
        );

        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        res.json({
            success: true,
            data: { user: user.toJSON(), accessToken, expiresIn: 900 },
        });
    } catch (err: any) {
        res.status(500).json({ success: false, error: 'Login failed' });
    }
});

// ---- POST /refresh ----
router.post('/refresh', async (req: Request, res: Response) => {
    try {
        const token = req.cookies?.refreshToken || req.body.refreshToken;
        if (!token) {
            return res.status(401).json({ success: false, error: 'Refresh token required' });
        }

        const storedToken = await RefreshToken.findOne({ token });
        if (!storedToken || storedToken.expiresAt < new Date()) {
            return res.status(401).json({ success: false, error: 'Invalid or expired refresh token' });
        }

        // Rotation: delete old, issue new
        const accessToken = generateAccessToken(storedToken.userId);
        const newRefreshToken = await generateRefreshToken(storedToken.userId);

        res.cookie('refreshToken', newRefreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        res.json({ success: true, data: { accessToken, expiresIn: 900 } });
    } catch (err: any) {
        res.status(500).json({ success: false, error: 'Token refresh failed' });
    }
});

// ---- POST /logout ----
router.post('/logout', authMiddleware, async (req: AuthRequest, res: Response) => {
    await RefreshToken.deleteMany({ userId: req.userId });

    await AuditLog.create(
        createAuditEntry({
            userId: req.userId!,
            action: 'user.logout',
            entityType: 'user',
            entityId: req.userId!,
            ip: getClientIp(req),
            userAgent: req.headers['user-agent'] || '',
        })
    );

    res.clearCookie('refreshToken');
    res.json({ success: true, message: 'Logged out' });
});

// ---- GET /me ----
router.get('/me', authMiddleware, async (req: AuthRequest, res: Response) => {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    res.json({ success: true, data: user.toJSON() });
});

// ---- PUT /onboarding ----
router.put('/onboarding', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const parsed = onboardingSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ success: false, error: parsed.error.issues[0].message });
        }

        const user = await User.findByIdAndUpdate(
            req.userId,
            {
                monthlyIncome: parsed.data.monthlyIncome,
                currency: parsed.data.currency,
                expenseCategories: parsed.data.expenseCategories,
                onboardingCompleted: true,
            },
            { new: true }
        );

        res.json({ success: true, data: user?.toJSON() });
    } catch (err: any) {
        res.status(500).json({ success: false, error: 'Onboarding failed' });
    }
});

// ---- POST /mfa/setup ----
router.post('/mfa/setup', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const user = await User.findById(req.userId);
        if (!user) return res.status(404).json({ success: false, error: 'User not found' });

        const secret = authenticator.generateSecret();
        const otpauthUrl = authenticator.keyuri(user.email, process.env.MFA_ISSUER || 'NextLedgr', secret);
        const qrCode = await QRCode.toDataURL(otpauthUrl);

        // Store secret temporarily (not enabled yet)
        user.mfaSecret = secret;
        await user.save();

        res.json({ success: true, data: { secret, qrCode, otpauthUrl } });
    } catch (err: any) {
        res.status(500).json({ success: false, error: 'MFA setup failed' });
    }
});

// ---- POST /mfa/verify ----
router.post('/mfa/verify', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        const { code } = req.body;
        if (!code) return res.status(400).json({ success: false, error: 'MFA code required' });

        const user = await User.findById(req.userId).select('+mfaSecret');
        if (!user || !user.mfaSecret) {
            return res.status(400).json({ success: false, error: 'MFA not set up' });
        }

        const valid = authenticator.verify({ token: code, secret: user.mfaSecret });
        if (!valid) {
            return res.status(401).json({ success: false, error: 'Invalid MFA code' });
        }

        user.mfaEnabled = true;
        await user.save();

        await AuditLog.create(
            createAuditEntry({
                userId: req.userId!,
                action: 'user.mfa_enable',
                entityType: 'user',
                entityId: req.userId!,
                ip: getClientIp(req),
                userAgent: req.headers['user-agent'] || '',
            })
        );

        res.json({ success: true, message: 'MFA enabled successfully' });
    } catch (err: any) {
        res.status(500).json({ success: false, error: 'MFA verification failed' });
    }
});

// ---- DELETE /mfa ----
router.delete('/mfa', authMiddleware, async (req: AuthRequest, res: Response) => {
    try {
        await User.findByIdAndUpdate(req.userId, { mfaEnabled: false, mfaSecret: null });

        await AuditLog.create(
            createAuditEntry({
                userId: req.userId!,
                action: 'user.mfa_disable',
                entityType: 'user',
                entityId: req.userId!,
                ip: getClientIp(req),
                userAgent: req.headers['user-agent'] || '',
            })
        );

        res.json({ success: true, message: 'MFA disabled' });
    } catch (err: any) {
        res.status(500).json({ success: false, error: 'MFA disable failed' });
    }
});

export default router;
