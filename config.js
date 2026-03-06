export const config = {
    embed: {
        title: "🎭 Reaction Roles",
        description: "React below to get your roles! Each emoji corresponds to a specific role.",
        color: "#5865F2", // Hex color
        thumbnail: null,   // URL or null
        image: null,       // URL or null
        footer: {
            text: "Stateless Reaction Bot",
            iconURL: null
        },
        author: {
            name: null,
            iconURL: null
        }
    },

    // Mapping of emoji to Role ID
    // You can use standard emojis or custom emoji IDs
    roles: [
        { emoji: "🔥", roleId: "123456789012345678", label: "Level 1" },
        { emoji: "⭐", roleId: "123456789012345679", label: "Subscriber" },
        { emoji: "💎", roleId: "123456789012345680", label: "VIP" }
    ]
};
