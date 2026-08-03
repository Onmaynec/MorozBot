import dotenv from 'dotenv'
import { resolve } from 'node:path'
import {
  Client,
  GatewayIntentBits,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
} from 'discord.js'
import { PrismaClient } from '@prisma/client'

dotenv.config({ path: resolve(process.cwd(), '../.env') })
dotenv.config({ path: resolve(process.cwd(), '.env'), override: true })

const required = ['DATABASE_URL', 'DISCORD_TOKEN', 'DISCORD_CLIENT_ID']
const missing = required.filter((name) => !process.env[name])
if (missing.length > 0) {
  throw new Error(`Не заданы обязательные переменные: ${missing.join(', ')}`)
}

const prisma = new PrismaClient()
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildPresences,
  ],
})

const commands = [
  new SlashCommandBuilder()
    .setName('moroz')
    .setDescription('Управление MorozBot')
    .addSubcommand((subcommand) =>
      subcommand.setName('status').setDescription('Показать состояние бота')
    )
    .addSubcommand((subcommand) =>
      subcommand.setName('sync').setDescription('Синхронизировать участников сервера')
    ),
].map((command) => command.toJSON())

function formatDate(timezone = 'Europe/Moscow') {
  try {
    return new Intl.DateTimeFormat('ru-RU', { timeZone: timezone }).format(new Date())
  } catch {
    return new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow' }).format(new Date())
  }
}

function formatTime(timezone = 'Europe/Moscow') {
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date())
  } catch {
    return new Intl.DateTimeFormat('ru-RU', {
      timeZone: 'Europe/Moscow',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date())
  }
}

function presenceStatus(member) {
  const status = member.presence?.status || 'offline'
  if (status === 'idle') return 'afk'
  if (status === 'online' || status === 'dnd') return 'online'
  return 'offline'
}

function defaultRole(member) {
  if (member.id === member.guild.ownerId) return 'OWNER'
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return 'ADMIN'
  if (member.permissions.has(PermissionFlagsBits.ManageGuild)) return 'MODERATOR'
  return 'MEMBER'
}

async function syncMember(member, settings) {
  if (member.user.bot) return

  const name = member.displayName || member.user.globalName || member.user.username
  const status = presenceStatus(member)
  const date = formatDate(settings.timezone)
  const time = formatTime(settings.timezone)
  const role = defaultRole(member)
  const existing = await prisma.guildUser.findUnique({
    where: {
      userId_guildId: {
        userId: member.id,
        guildId: member.guild.id,
      },
    },
  })

  await prisma.user.upsert({
    where: { userId: member.id },
    update: {
      username: member.user.globalName || member.user.username,
      discriminator: member.user.discriminator,
      avatar: member.user.displayAvatarURL({ size: 256 }),
    },
    create: {
      userId: member.id,
      username: member.user.globalName || member.user.username,
      discriminator: member.user.discriminator,
      avatar: member.user.displayAvatarURL({ size: 256 }),
    },
  })

  if (!existing) {
    await prisma.guildUser.create({
      data: {
        userId: member.id,
        guildId: member.guild.id,
        name,
        status,
        date,
        time,
        role,
      },
    })
    return
  }

  const statusChanged = existing.status !== status || existing.date !== date
  const update = {}
  if (existing.name !== name) update.name = name
  if (statusChanged) Object.assign(update, { status, date, time })
  if (
    role === 'OWNER' ||
    (role === 'ADMIN' && existing.role !== 'OWNER') ||
    (role === 'MODERATOR' && ['MEMBER', 'GUEST', 'VIEWER', 'EDITOR'].includes(existing.role))
  ) {
    update.role = role
  }

  if (Object.keys(update).length > 0) {
    await prisma.guildUser.update({
      where: { id: existing.id },
      data: update,
    })
  }

  if (statusChanged && existing.status) {
    const elapsedHours = Math.max(
      0,
      Math.min(24, (Date.now() - existing.updatedAt.getTime()) / 3_600_000)
    )
    const onlineHours = existing.status === 'online' ? elapsedHours : 0
    const afkHours = existing.status === 'afk' ? elapsedHours : 0

    await prisma.$transaction([
      prisma.statusHistory.create({
        data: {
          userId: member.id,
          guildId: member.guild.id,
          name,
          oldStatus: existing.status,
          newStatus: status,
          oldTime: existing.time,
          newTime: time,
          reason: status === 'afk' ? 'Discord idle' : null,
          date,
        },
      }),
      prisma.userStat.upsert({
        where: {
          userId_guildId_date: {
            userId: member.id,
            guildId: member.guild.id,
            date,
          },
        },
        update: {
          onlineHours: { increment: onlineHours },
          afkHours: { increment: afkHours },
          changesCount: { increment: 1 },
        },
        create: {
          userId: member.id,
          guildId: member.guild.id,
          date,
          onlineHours,
          afkHours,
          changesCount: 1,
        },
      }),
    ])
  }
}

async function syncGuild(guild) {
  const settings = await prisma.guildSettings.upsert({
    where: { guildId: guild.id },
    update: {
      guildName: guild.name,
      icon: guild.iconURL({ size: 256 }),
    },
    create: {
      guildId: guild.id,
      guildName: guild.name,
      icon: guild.iconURL({ size: 256 }),
    },
  })

  const members = await guild.members.fetch()
  const humans = [...members.values()].filter((member) => !member.user.bot)

  for (let index = 0; index < humans.length; index += 25) {
    const batch = humans.slice(index, index + 25)
    await Promise.allSettled(batch.map((member) => syncMember(member, settings)))
  }

  return humans.length
}

async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN)
  const guildId = process.env.DISCORD_GUILD_ID
  const route = guildId
    ? Routes.applicationGuildCommands(process.env.DISCORD_CLIENT_ID, guildId)
    : Routes.applicationCommands(process.env.DISCORD_CLIENT_ID)

  await rest.put(route, { body: commands })
  console.log(`✅ Slash-команды зарегистрированы ${guildId ? 'для тестового сервера' : 'глобально'}`)
}

client.once('ready', async () => {
  console.log(`❄️ MorozBot v3.1.0 запущен как ${client.user.tag}`)
  client.user.setActivity('контракты • /moroz')

  try {
    await registerCommands()
  } catch (error) {
    console.error('Не удалось зарегистрировать slash-команды:', error)
  }

  if (process.env.BOT_SYNC_ON_START !== 'false') {
    for (const guild of client.guilds.cache.values()) {
      try {
        const count = await syncGuild(guild)
        console.log(`🔄 ${guild.name}: синхронизировано ${count} участников`)
      } catch (error) {
        console.error(`Ошибка синхронизации ${guild.name}:`, error)
      }
    }
  }
})

client.on('guildCreate', async (guild) => {
  try {
    await syncGuild(guild)
  } catch (error) {
    console.error('Guild sync error:', error)
  }
})

client.on('guildMemberAdd', async (member) => {
  const settings = await prisma.guildSettings.findUnique({ where: { guildId: member.guild.id } })
  if (settings) await syncMember(member, settings)
})

client.on('guildMemberUpdate', async (oldMember, newMember) => {
  const settings = await prisma.guildSettings.findUnique({ where: { guildId: newMember.guild.id } })
  if (settings) await syncMember(newMember, settings)
})

client.on('presenceUpdate', async (oldPresence, newPresence) => {
  const member = newPresence.member
  if (!member || member.user.bot) return

  const settings = await prisma.guildSettings.findUnique({ where: { guildId: member.guild.id } })
  if (settings) await syncMember(member, settings)
})

client.on('guildMemberRemove', async (member) => {
  const settings = await prisma.guildSettings.findUnique({ where: { guildId: member.guild.id } })
  await prisma.guildUser
    .update({
      where: { userId_guildId: { userId: member.id, guildId: member.guild.id } },
      data: {
        status: 'offline',
        date: formatDate(settings?.timezone),
        time: formatTime(settings?.timezone),
      },
    })
    .catch(() => {})
})

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand() || interaction.commandName !== 'moroz') return

  const subcommand = interaction.options.getSubcommand()
  if (subcommand === 'status') {
    await interaction.reply({
      ephemeral: true,
      content: [
        '❄️ **MorozBot v3.1.0**',
        `Серверов: ${client.guilds.cache.size}`,
        `Аптайм: ${Math.floor(process.uptime())} сек.`,
        `Задержка: ${client.ws.ping} мс`,
      ].join('\n'),
    })
    return
  }

  if (subcommand === 'sync') {
    if (!interaction.guild || !interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      await interaction.reply({ ephemeral: true, content: 'Недостаточно прав для синхронизации.' })
      return
    }

    await interaction.deferReply({ ephemeral: true })
    try {
      const count = await syncGuild(interaction.guild)
      await interaction.editReply(`✅ Синхронизировано участников: ${count}`)
    } catch (error) {
      console.error('Manual sync error:', error)
      await interaction.editReply('❌ Не удалось выполнить синхронизацию. Проверьте логи бота.')
    }
  }
})

async function shutdown(signal) {
  console.log(`Получен ${signal}, завершаю работу...`)
  client.destroy()
  await prisma.$disconnect()
  process.exit()
}

process.once('SIGINT', () => void shutdown('SIGINT'))
process.once('SIGTERM', () => void shutdown('SIGTERM'))

client.login(process.env.DISCORD_TOKEN).catch(async (error) => {
  console.error('Не удалось запустить Discord-бота:', error)
  await prisma.$disconnect()
  process.exit(1)
})
