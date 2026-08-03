import { Router } from 'express'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import speakeasy from 'speakeasy'
import QRCode from 'qrcode'
import { randomBytes } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import { env } from '../config/env.js'
import { authMiddleware } from '../middleware/auth.js'

const router = Router()
const prisma = new PrismaClient()
const JWT_EXPIRES_IN = '7d'
const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000
const ADMINISTRATOR = 1n << 3n
const MANAGE_GUILD = 1n << 5n

function hasPermission(permissionValue, permission) {
  try {
    return (BigInt(permissionValue || '0') & permission) === permission
  } catch {
    return false
  }
}

function discordRole(guild) {
  if (guild.owner) return 'OWNER'
  if (hasPermission(guild.permissions, ADMINISTRATOR) || hasPermission(guild.permissions, MANAGE_GUILD)) {
    return 'ADMIN'
  }
  return 'MEMBER'
}

function avatarUrl(user) {
  if (!user.avatar) return null
  return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=256`
}

async function exchangeDiscordCode(code) {
  if (!env.discordClientId || !env.discordClientSecret || !env.discordRedirectUri) {
    throw new Error('Discord OAuth не настроен на сервере')
  }

  const body = new URLSearchParams({
    client_id: env.discordClientId,
    client_secret: env.discordClientSecret,
    grant_type: 'authorization_code',
    code,
    redirect_uri: env.discordRedirectUri,
  })
  const response = await fetch('https://discord.com/api/v10/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (!response.ok) throw new Error(`Discord отклонил OAuth-код: ${response.status}`)
  return response.json()
}

async function discordRequest(path, accessToken) {
  const response = await fetch(`https://discord.com/api/v10${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!response.ok) throw new Error(`Discord API error ${response.status} for ${path}`)
  return response.json()
}

async function createSession(userId, guildId, req) {
  await prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } })
  const token = jwt.sign({ userId, guildId }, env.jwtSecret, { expiresIn: JWT_EXPIRES_IN })
  await prisma.session.create({
    data: {
      userId,
      token,
      expiresAt: new Date(Date.now() + SESSION_LIFETIME_MS),
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    },
  })
  return token
}

function userResponse(user, role, twoFactorEnabled) {
  return {
    id: user.userId,
    username: user.username,
    discriminator: user.discriminator,
    avatar: user.avatar,
    email: user.email,
    role,
    twoFactorEnabled,
  }
}

async function verifySecondFactor(twoFactor, code, consumeBackupCode = true) {
  const normalizedCode = String(code || '').trim()
  if (!normalizedCode) return false

  const totpValid = speakeasy.totp.verify({
    secret: twoFactor.secret,
    encoding: 'base32',
    token: normalizedCode,
    window: 2,
  })
  if (totpValid) return true

  const backupHashes = JSON.parse(twoFactor.backupCodes || '[]')
  for (let index = 0; index < backupHashes.length; index += 1) {
    if (await bcrypt.compare(normalizedCode.toUpperCase(), backupHashes[index])) {
      if (consumeBackupCode) {
        backupHashes.splice(index, 1)
        await prisma.twoFactor.update({
          where: { userId: twoFactor.userId },
          data: { backupCodes: JSON.stringify(backupHashes) },
        })
      }
      return true
    }
  }
  return false
}

router.post('/login', async (req, res) => {
  try {
    const { code, guildId } = req.body
    if (!code || !guildId) return res.status(400).json({ error: 'Необходимы code и guildId' })

    const oauth = await exchangeDiscordCode(String(code))
    const [discordUser, discordGuilds] = await Promise.all([
      discordRequest('/users/@me', oauth.access_token),
      discordRequest('/users/@me/guilds', oauth.access_token),
    ])

    const installedGuilds = await prisma.guildSettings.findMany({
      where: { guildId: { in: discordGuilds.map((guild) => guild.id) } },
    })
    const installedIds = new Set(installedGuilds.map((guild) => guild.guildId))
    const availableGuilds = discordGuilds.filter((guild) => installedIds.has(guild.id))
    const selectedGuild = availableGuilds.find((guild) => guild.id === String(guildId))
    if (!selectedGuild) {
      return res.status(403).json({
        error: 'Бот не установлен на выбранном сервере или у пользователя нет доступа',
      })
    }

    const user = await prisma.user.upsert({
      where: { userId: discordUser.id },
      update: {
        username: discordUser.global_name || discordUser.username,
        discriminator: discordUser.discriminator,
        avatar: avatarUrl(discordUser),
        email: discordUser.email || null,
      },
      create: {
        userId: discordUser.id,
        username: discordUser.global_name || discordUser.username,
        discriminator: discordUser.discriminator,
        avatar: avatarUrl(discordUser),
        email: discordUser.email || null,
      },
    })

    for (const guild of availableGuilds) {
      const mappedRole = discordRole(guild)
      const update = { name: discordUser.global_name || discordUser.username }
      if (mappedRole === 'OWNER' || mappedRole === 'ADMIN') update.role = mappedRole
      await prisma.guildUser.upsert({
        where: { userId_guildId: { userId: discordUser.id, guildId: guild.id } },
        update,
        create: {
          userId: discordUser.id,
          guildId: guild.id,
          name: discordUser.global_name || discordUser.username,
          role: mappedRole,
        },
      })
    }

    const memberships = await prisma.guildUser.findMany({
      where: {
        userId: user.userId,
        guildId: { in: availableGuilds.map((guild) => guild.id) },
      },
    })
    const roleByGuild = new Map(memberships.map((entry) => [entry.guildId, entry.role]))
    const twoFactor = await prisma.twoFactor.findUnique({ where: { userId: user.userId } })
    const guilds = availableGuilds.map((guild) => ({
      id: guild.id,
      name: guild.name,
      icon: guild.icon,
      role: roleByGuild.get(guild.id) || discordRole(guild),
    }))

    if (twoFactor?.enabled) {
      const tempToken = jwt.sign(
        { userId: user.userId, guildId: String(guildId), requires2FA: true },
        env.jwtSecret,
        { expiresIn: '5m' }
      )
      return res.json({ requires2FA: true, tempToken })
    }

    const token = await createSession(user.userId, String(guildId), req)
    return res.json({
      user: userResponse(user, roleByGuild.get(String(guildId)) || 'MEMBER', false),
      token,
      guilds,
    })
  } catch (error) {
    console.error('Login error:', error)
    return res.status(500).json({ error: 'Ошибка входа через Discord' })
  }
})

router.post('/2fa/verify', async (req, res) => {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Требуется временный токен' })
    }

    const decoded = jwt.verify(authHeader.slice(7), env.jwtSecret)
    if (!decoded.requires2FA) return res.status(400).json({ error: 'Неверный тип токена' })

    const twoFactor = await prisma.twoFactor.findUnique({ where: { userId: decoded.userId } })
    if (!twoFactor?.enabled || !(await verifySecondFactor(twoFactor, req.body.code))) {
      return res.status(400).json({ error: 'Неверный код 2FA' })
    }

    const user = await prisma.user.findUnique({ where: { userId: decoded.userId } })
    const membership = await prisma.guildUser.findUnique({
      where: { userId_guildId: { userId: decoded.userId, guildId: decoded.guildId } },
    })
    const token = await createSession(decoded.userId, decoded.guildId, req)
    return res.json({ user: userResponse(user, membership?.role || 'MEMBER', true), token })
  } catch (error) {
    console.error('2FA verify error:', error)
    return res.status(401).json({ error: 'Временный токен недействителен' })
  }
})

router.post('/2fa/setup', authMiddleware, async (req, res) => {
  try {
    const secret = speakeasy.generateSecret({
      name: `MorozBot:${req.user.userId}`,
      issuer: 'MorozBot',
      length: 32,
    })
    await prisma.twoFactor.upsert({
      where: { userId: req.user.userId },
      update: { secret: secret.base32, enabled: false, backupCodes: '[]' },
      create: {
        userId: req.user.userId,
        secret: secret.base32,
        enabled: false,
        backupCodes: '[]',
      },
    })
    return res.json({ secret: secret.base32, qrCode: await QRCode.toDataURL(secret.otpauth_url) })
  } catch (error) {
    console.error('2FA setup error:', error)
    return res.status(500).json({ error: 'Ошибка настройки 2FA' })
  }
})

router.post('/2fa/enable', authMiddleware, async (req, res) => {
  try {
    const twoFactor = await prisma.twoFactor.findUnique({ where: { userId: req.user.userId } })
    if (!twoFactor || twoFactor.enabled) {
      return res.status(400).json({ error: 'Сначала создайте новую настройку 2FA' })
    }

    const verified = speakeasy.totp.verify({
      secret: twoFactor.secret,
      encoding: 'base32',
      token: String(req.body.code || ''),
      window: 2,
    })
    if (!verified) return res.status(400).json({ error: 'Неверный код 2FA' })

    const backupCodes = Array.from({ length: 8 }, () => randomBytes(5).toString('hex').toUpperCase())
    const backupHashes = await Promise.all(backupCodes.map((code) => bcrypt.hash(code, 10)))
    await prisma.twoFactor.update({
      where: { userId: req.user.userId },
      data: { enabled: true, backupCodes: JSON.stringify(backupHashes) },
    })
    return res.json({ enabled: true, backupCodes })
  } catch (error) {
    console.error('2FA enable error:', error)
    return res.status(500).json({ error: 'Ошибка включения 2FA' })
  }
})

router.post('/2fa/disable', authMiddleware, async (req, res) => {
  try {
    const twoFactor = await prisma.twoFactor.findUnique({ where: { userId: req.user.userId } })
    if (!twoFactor?.enabled) return res.status(400).json({ error: '2FA не включена' })
    if (!(await verifySecondFactor(twoFactor, req.body.code, false))) {
      return res.status(400).json({ error: 'Неверный код 2FA' })
    }
    await prisma.twoFactor.delete({ where: { userId: req.user.userId } })
    return res.json({ success: true })
  } catch (error) {
    console.error('2FA disable error:', error)
    return res.status(500).json({ error: 'Ошибка отключения 2FA' })
  }
})

router.get('/me', authMiddleware, async (req, res) => {
  const twoFactor = await prisma.twoFactor.findUnique({ where: { userId: req.user.userId } })
  return res.json({
    id: req.user.userId,
    username: req.user.username,
    discriminator: req.user.discriminator,
    avatar: req.user.avatar,
    email: req.user.email,
    twoFactorEnabled: twoFactor?.enabled || false,
  })
})

router.post('/logout', authMiddleware, async (req, res) => {
  await prisma.session.delete({ where: { id: req.session.id } })
  return res.json({ success: true })
})

export { router as authRouter }
