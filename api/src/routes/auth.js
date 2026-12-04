import { Router } from 'express'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import speakeasy from 'speakeasy'
import QRCode from 'qrcode'
import { PrismaClient } from '@prisma/client'

const router = Router()
const prisma = new PrismaClient()

const JWT_SECRET = process.env.JWT_SECRET
if (!JWT_SECRET || JWT_SECRET.length < 32 || /^(your[-_]|change[-_]|example|placeholder)/i.test(JWT_SECRET)) {
  throw new Error('JWT_SECRET должен быть случайной строкой не короче 32 символов')
}
const JWT_EXPIRES_IN = '7d'

// Discord OAuth login
router.post('/login', async (req, res) => {
  try {
    const { code, guildId } = req.body

    // In production, verify Discord OAuth code here
    // For now, we'll use a mock verification
    
    // Get or create user
    let user = await prisma.user.findUnique({
      where: { userId: code }, // Using code as userId for demo
    })

    if (!user) {
      user = await prisma.user.create({
        data: {
          userId: code,
          username: 'User ' + code.slice(0, 8),
        },
      })
    }

    // Get user's guilds
    const guildUsers = await prisma.guildUser.findMany({
      where: { userId: user.userId },
      include: {
        guild: true,
      },
    })

    const guilds = guildUsers.map(gu => ({
      id: gu.guildId,
      name: gu.guild?.guildName || 'Unknown',
      role: gu.role,
    }))

    // Check if 2FA is required
    const twoFactor = await prisma.twoFactor.findUnique({
      where: { userId: user.userId },
    })

    if (twoFactor?.enabled) {
      // Return temp token for 2FA verification
      const tempToken = jwt.sign(
        { userId: user.userId, guildId, requires2FA: true },
        JWT_SECRET,
        { expiresIn: '5m' }
      )

      return res.json({
        requires2FA: true,
        tempToken,
      })
    }

    // Create session
    const token = jwt.sign(
      { userId: user.userId, guildId },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    )

    await prisma.session.create({
      data: {
        userId: user.userId,
        token,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      },
    })

    res.json({
      user: {
        id: user.userId,
        username: user.username,
        discriminator: user.discriminator,
        avatar: user.avatar,
        email: user.email,
        role: guildUsers.find(gu => gu.guildId === guildId)?.role || 'MEMBER',
        twoFactorEnabled: twoFactor?.enabled || false,
      },
      token,
      guilds,
    })
  } catch (error) {
    console.error('Login error:', error)
    res.status(500).json({ error: 'Ошибка входа' })
  }
})

// Verify 2FA
router.post('/2fa/verify', async (req, res) => {
  try {
    const { code } = req.body
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Требуется токен' })
    }

    const tempToken = authHeader.substring(7)
    const decoded = jwt.verify(tempToken, JWT_SECRET)

    if (!decoded.requires2FA) {
      return res.status(400).json({ error: 'Неверный токен' })
    }

    const twoFactor = await prisma.twoFactor.findUnique({
      where: { userId: decoded.userId },
    })

    if (!twoFactor) {
      return res.status(400).json({ error: '2FA не настроена' })
    }

    const verified = speakeasy.totp.verify({
      secret: twoFactor.secret,
      encoding: 'base32',
      token: code,
      window: 2,
    })

    if (!verified) {
      return res.status(400).json({ error: 'Неверный код' })
    }

    // Create full session
    const token = jwt.sign(
      { userId: decoded.userId, guildId: decoded.guildId },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    )

    await prisma.session.create({
      data: {
        userId: decoded.userId,
        token,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      },
    })

    const user = await prisma.user.findUnique({
      where: { userId: decoded.userId },
    })

    res.json({
      user: {
        id: user.userId,
        username: user.username,
        avatar: user.avatar,
        twoFactorEnabled: true,
      },
      token,
    })
  } catch (error) {
    console.error('2FA verify error:', error)
    res.status(500).json({ error: 'Ошибка проверки' })
  }
})

// Setup 2FA
router.post('/2fa/setup', async (req, res) => {
  try {
    const authHeader = req.headers.authorization
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Требуется авторизация' })
    }

    const token = authHeader.substring(7)
    const decoded = jwt.verify(token, JWT_SECRET)

    const secret = speakeasy.generateSecret({
      name: `ContractsBot:${decoded.userId}`,
      length: 32,
    })

    // Save secret temporarily (not enabled yet)
    await prisma.twoFactor.upsert({
      where: { userId: decoded.userId },
      update: { secret: secret.base32, enabled: false },
      create: { userId: decoded.userId, secret: secret.base32, enabled: false },
    })

    // Generate QR code
    const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url)

    res.json({
      secret: secret.base32,
      qrCode: qrCodeUrl,
    })
  } catch (error) {
    console.error('2FA setup error:', error)
    res.status(500).json({ error: 'Ошибка настройки' })
  }
})

// Disable 2FA
router.post('/2fa/disable', async (req, res) => {
  try {
    const { code } = req.body
    const authHeader = req.headers.authorization
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Требуется авторизация' })
    }

    const token = authHeader.substring(7)
    const decoded = jwt.verify(token, JWT_SECRET)

    const twoFactor = await prisma.twoFactor.findUnique({
      where: { userId: decoded.userId },
    })

    if (!twoFactor || !twoFactor.enabled) {
      return res.status(400).json({ error: '2FA не включена' })
    }

    const verified = speakeasy.totp.verify({
      secret: twoFactor.secret,
      encoding: 'base32',
      token: code,
      window: 2,
    })

    if (!verified) {
      return res.status(400).json({ error: 'Неверный код' })
    }

    await prisma.twoFactor.delete({
      where: { userId: decoded.userId },
    })

    res.json({ success: true })
  } catch (error) {
    console.error('2FA disable error:', error)
    res.status(500).json({ error: 'Ошибка отключения' })
  }
})

// Get current user
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Требуется авторизация' })
    }

    const token = authHeader.substring(7)
    const decoded = jwt.verify(token, JWT_SECRET)

    const user = await prisma.user.findUnique({
      where: { userId: decoded.userId },
    })

    const twoFactor = await prisma.twoFactor.findUnique({
      where: { userId: decoded.userId },
    })

    res.json({
      id: user.userId,
      username: user.username,
      discriminator: user.discriminator,
      avatar: user.avatar,
      email: user.email,
      twoFactorEnabled: twoFactor?.enabled || false,
    })
  } catch (error) {
    console.error('Get user error:', error)
    res.status(500).json({ error: 'Ошибка получения данных' })
  }
})

export { router as authRouter }
