import { Client, GatewayIntentBits, Partials, EmbedBuilder } from 'discord.js';
import dotenv from 'dotenv';
import chalk from 'chalk';
import { config } from './config.js';

dotenv.config();

const { BOT_TOKEN, CHANNEL_ID, LOG_CHANNEL_ID, ACTIVITY_TYPE, ACTIVITY_NAME } = process.env;

if (!BOT_TOKEN || !CHANNEL_ID) {
    console.error(chalk.red('Missing required environment variables in .env (BOT_TOKEN, CHANNEL_ID)'));
    process.exit(1);
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.MessageContent
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

let targetMessageId = null;

/**
 * Builds the embed from the config file
 */
function buildEmbed() {
    const embed = new EmbedBuilder()
        .setTitle(config.embed.title)
        .setDescription(config.embed.description)
        .setColor(config.embed.color || '#5865F2');

    if (config.embed.thumbnail) embed.setThumbnail(config.embed.thumbnail);
    if (config.embed.image) embed.setImage(config.embed.image);

    if (config.embed.footer && config.embed.footer.text) {
        embed.setFooter({
            text: config.embed.footer.text,
            iconURL: config.embed.footer.iconURL || null
        });
    }

    if (config.embed.author && config.embed.author.name) {
        embed.setAuthor({
            name: config.embed.author.name,
            iconURL: config.embed.author.iconURL || null
        });
    }

    // Optional: Add roles list to description if not already there
    const rolesList = config.roles.map(r => `${r.emoji} — <@&${r.roleId}> ${r.label ? `(${r.label})` : ''}`).join('\n');
    if (rolesList) {
        embed.addFields({ name: 'Available Roles', value: rolesList });
    }

    return embed;
}

client.once('clientReady', async () => {
    console.log(chalk.green(`Logged in as ${client.user.tag}`));

    // ── Set Activity ───────────────────
    if (ACTIVITY_NAME) {
        const typeMap = {
            'PLAYING': 0,
            'STREAMING': 1,
            'LISTENING': 2,
            'WATCHING': 3,
            'CUSTOM': 4,
            'COMPETING': 5
        };
        client.user.setActivity(ACTIVITY_NAME, { type: typeMap[ACTIVITY_TYPE?.toUpperCase()] || 0 });
        console.log(chalk.cyan(`Activity set: ${ACTIVITY_TYPE || 'PLAYING'} ${ACTIVITY_NAME}`));
    }

    try {
        const channel = await client.channels.fetch(CHANNEL_ID);
        if (!channel || !channel.isTextBased()) {
            throw new Error(`Channel ${CHANNEL_ID} not found or is not a text channel.`);
        }

        console.log(chalk.blue(`Searching for existing panel in channel: ${channel.name}`));

        // Fetch last 50 messages to find if we already posted the panel
        const messages = await channel.messages.fetch({ limit: 50 });
        const existingPanel = messages.find(m => m.author.id === client.user.id && m.embeds.length > 0);

        const embed = buildEmbed();

        if (existingPanel) {
            console.log(chalk.blue(`Existing panel found (${existingPanel.id}). Updating...`));
            await existingPanel.edit({ embeds: [embed] });
            targetMessageId = existingPanel.id;
        } else {
            console.log(chalk.yellow('No existing panel found. Sending new message...'));
            const newMessage = await channel.send({ embeds: [embed] });
            targetMessageId = newMessage.id;
        }

        // Ensure all configured reactions are present
        const message = await channel.messages.fetch(targetMessageId);
        for (const entry of config.roles) {
            // Small delay to prevent rate limit spikes on startup
            await new Promise(r => setTimeout(r, 200));
            try {
                await message.react(entry.emoji);
            } catch (e) {
                console.warn(chalk.yellow(`Could not react with ${entry.emoji}: ${e.message}`));
            }
        }

        console.log(chalk.green(`Panel is active on message: ${targetMessageId}`));
    } catch (err) {
        console.error(chalk.red(`Initialization error: ${err.message}`));
    }
});

async function sendLog(guild, user, role, emoji, action) {
    if (!LOG_CHANNEL_ID) return;

    try {
        const logChannel = await guild.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
        if (!logChannel) return;

        const color = action === 'add' ? '#57F287' : '#ED4245';
        const symbol = action === 'add' ? '✅' : '➖';

        const embed = new EmbedBuilder()
            .setColor(color)
            .setAuthor({ name: `${user.tag}`, iconURL: user.displayAvatarURL({ dynamic: true }) })
            .setTitle(`${symbol} Role ${action === 'add' ? 'Assigned' : 'Removed'}`)
            .addFields(
                { name: '👤 User', value: `<@${user.id}> \`(${user.id})\``, inline: true },
                { name: '🎭 Role', value: `<@&${role.id}> \`(${role.id})\``, inline: true },
                { name: '😀 Emoji', value: emoji, inline: true },
                { name: '📺 Channel', value: `<#${CHANNEL_ID}>`, inline: true },
            )
            .setTimestamp();

        await logChannel.send({ embeds: [embed] });
    } catch (e) {
        console.error(chalk.red(`Failed to send log: ${e.message}`));
    }
}

async function handleReaction(reaction, user, add = true) {
    if (user.bot) return;
    if (reaction.message.id !== targetMessageId) return;

    if (reaction.partial) {
        try {
            await reaction.fetch();
        } catch (error) {
            console.error('Something went wrong when fetching the reaction:', error);
            return;
        }
    }

    // Find the role in config
    const emojiKey = reaction.emoji.id ? `<${reaction.emoji.animated ? 'a' : ''}:${reaction.emoji.name}:${reaction.emoji.id}>` : reaction.emoji.name;
    const entry = config.roles.find(r => r.emoji === emojiKey || r.emoji === reaction.emoji.name);

    if (!entry) return;

    const guild = reaction.message.guild;
    const member = await guild.members.fetch(user.id);
    const role = guild.roles.cache.get(entry.roleId);

    if (!role) {
        console.warn(chalk.yellow(`Role ${entry.roleId} not found in guild.`));
        return;
    }

    try {
        if (add) {
            await member.roles.add(role);
            console.log(chalk.green(`Added role ${role.name} to ${user.tag}`));
            await sendLog(guild, user, role, emojiKey, 'add');
        } else {
            await member.roles.remove(role);
            console.log(chalk.red(`Removed role ${role.name} from ${user.tag}`));
            await sendLog(guild, user, role, emojiKey, 'remove');
        }
    } catch (err) {
        if (err.code === 50013) {
            console.error(chalk.red(`[Error 50013] Missing Permissions to ${add ? 'add' : 'remove'} role "${role.name}".`));
            console.error(chalk.yellow(`TIP: My role MUST be ABOVE the "${role.name}" role in your Server Settings > Roles.`));
        } else {
            console.error(chalk.red(`Failed to ${add ? 'add' : 'remove'} role: ${err.message}`));
        }
    }
}

client.on('messageReactionAdd', (reaction, user) => handleReaction(reaction, user, true));
client.on('messageReactionRemove', (reaction, user) => handleReaction(reaction, user, false));

client.login(BOT_TOKEN);
