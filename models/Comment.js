const mongoose = require('mongoose');

const CommentSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    gameId: { type: mongoose.Schema.Types.ObjectId, ref: 'Game', required: true },
    nickname: { type: String, required: true },
    avatar: { type: String, default: '' },
    text: { type: String, required: true },
    rating: { type: Number, default: 0 },
    date: { type: Date, default: Date.now },
    status: { type: String, default: 'На перевірці' }
});

module.exports = mongoose.model('Comment', CommentSchema);