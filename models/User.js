const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    nickname: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, default: 'user' },
    isBlocked: {
        type: Boolean,
        default: false
    },

    firstName: { type: String, default: "" },
    lastName: { type: String, default: "" },
    gender: { type: String, default: "" },
    country: { type: String, default: "" },


    avatar: { type: String, default: "/avatar.jpg" },
    banner: { type: String, default: "/banner.jpg" },

    platforms: {
        epicGames: { type: Boolean, default: true },
        ps: { type: Boolean, default: true },
        xbox: { type: Boolean, default: true },
        steam: { type: Boolean, default: true }
    },

    games: [{
        gameId: { type: String, required: true },
        title: { type: String, required: true },
        year: { type: String },
        genre: { type: String },
        img: { type: String },
        status: { type: String, enum: ['played', 'wishlist', 'liked', 'playing', 'remove'], required: true },
        rating: { type: Number, default: 0 }
    }],

    dislikedGames: [{ type: String }]


}, {
    timestamps: true
});

module.exports = mongoose.model('User', userSchema);